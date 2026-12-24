using System;
using System.Drawing;
using System.Windows.Forms;
using System.Management;
using System.Diagnostics;
using System.Collections.Generic;
using System.Text;

namespace DHScanner
{
    public class MainForm : Form
    {
        private Button startButton;
        private Label statusLabel;
        private string targetBaseUrl = "https://dh-servicehub.com/hardware-scanner";
        private const string ScannerVersion = "2";

        public MainForm()
        {
            this.Text = "DH Hardware Scanner v2";
            this.Size = new Size(420, 260);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.BackColor = Color.White;

            Label titleLabel = new Label();
            titleLabel.Text = "DH NOTEBOOK";
            titleLabel.Font = new Font("Arial", 20, FontStyle.Bold);
            titleLabel.ForeColor = Color.ForestGreen;
            titleLabel.AutoSize = true;
            titleLabel.Location = new Point(100, 28);
            this.Controls.Add(titleLabel);

            Label subtitleLabel = new Label();
            subtitleLabel.Text = "System Information Scanner v2";
            subtitleLabel.Font = new Font("Arial", 10, FontStyle.Regular);
            subtitleLabel.ForeColor = Color.Gray;
            subtitleLabel.AutoSize = true;
            subtitleLabel.Location = new Point(108, 60);
            this.Controls.Add(subtitleLabel);

            startButton = new Button();
            startButton.Text = "เริ่มตรวจสอบสเปคเครื่อง";
            startButton.Font = new Font("Tahoma", 12, FontStyle.Bold);
            startButton.Size = new Size(260, 50);
            startButton.Location = new Point(72, 102);
            startButton.BackColor = Color.FromArgb(40, 167, 69);
            startButton.ForeColor = Color.White;
            startButton.FlatStyle = FlatStyle.Flat;
            startButton.Cursor = Cursors.Hand;
            startButton.Click += new EventHandler(StartButton_Click);
            this.Controls.Add(startButton);

            statusLabel = new Label();
            statusLabel.Text = "คลิกปุ่มเพื่ออ่านค่า Hardware แล้วไปที่หน้าเว็บ";
            statusLabel.Font = new Font("Tahoma", 9, FontStyle.Regular);
            statusLabel.AutoSize = true;
            statusLabel.Location = new Point(76, 170);
            this.Controls.Add(statusLabel);
        }

        private void StartButton_Click(object sender, EventArgs e)
        {
            try
            {
                startButton.Enabled = false;
                startButton.Text = "กำลังดึงข้อมูล...";
                statusLabel.Text = "กำลังประมวลผล กรุณารอสักครู่...";
                Application.DoEvents();

                // 1. รุ่นเครื่อง (Laptop / All-in-One)
                string brand = CleanHardwareValue(GetWmiData("SELECT Manufacturer FROM Win32_ComputerSystem", "Manufacturer"));
                string sysModel = CleanHardwareValue(GetWmiData("SELECT Model FROM Win32_ComputerSystem", "Model"));
                string productVersion = CleanHardwareValue(GetWmiData("SELECT Version FROM Win32_ComputerSystemProduct", "Version"));
                string model = BuildDeviceModel(sysModel, productVersion);

                // 2. หน้าจอทั้งหมด (แยก จอแล็ปท็อป ขึ้นก่อน มอนิเตอร์ + ดึงครบแม้พับฝาจอ)
                string monitorId = GetMonitorInfo();

                // 3. พัดลม / คีย์บอร์ด / ลำโพง (หากไม่มีรหัสเฉพาะ ให้เป็นค่าว่าง)
                string fan = GetSpecificFanInfo();
                string keyboard = GetSpecificKeyboardInfo();
                string speaker = GetSpecificSpeakerInfo();

                // 4. ข้อมูลฮาร์ดแวร์เพิ่มเติม (ตัด SerialNumber เมนบอร์ดออกเพื่อ PDPA)
                string board = CleanHardwareValue(GetWmiData("SELECT Product FROM Win32_BaseBoard", "Product"));
                string disk = GetWmiData("SELECT Model FROM Win32_DiskDrive", "Model");
                string ramPart = GetWmiData("SELECT PartNumber FROM Win32_PhysicalMemory", "PartNumber");
                string battery = GetWmiData("SELECT Name FROM Win32_Battery", "Name");

                // Clean nulls
                brand = brand ?? "";
                model = model ?? "";
                monitorId = monitorId ?? "";
                fan = fan ?? "";
                keyboard = keyboard ?? "";
                speaker = speaker ?? "";
                board = board ?? "";
                disk = disk ?? "";
                ramPart = ramPart ?? "";
                battery = battery ?? "";

                // สร้าง Query String
                string queryParams = string.Format(
                    "?v={0}&brand={1}&model={2}&monitor={3}&fan={4}&keyboard={5}&speaker={6}&board={7}&disk={8}&ram={9}&battery={10}",
                    Uri.EscapeDataString(ScannerVersion),
                    Uri.EscapeDataString(brand),
                    Uri.EscapeDataString(model),
                    Uri.EscapeDataString(monitorId),
                    Uri.EscapeDataString(fan),
                    Uri.EscapeDataString(keyboard),
                    Uri.EscapeDataString(speaker),
                    Uri.EscapeDataString(board),
                    Uri.EscapeDataString(disk),
                    Uri.EscapeDataString(ramPart),
                    Uri.EscapeDataString(battery)
                );

                string targetUrl = targetBaseUrl + queryParams;

                // เปิดเบราว์เซอร์
                Process.Start(new ProcessStartInfo
                {
                    FileName = targetUrl,
                    UseShellExecute = true
                });

                statusLabel.Text = "สำเร็จ! เปิดหน้าเว็บเรียบร้อยแล้ว";
                startButton.Text = "เริ่มตรวจสอบสเปคเครื่อง";
                startButton.Enabled = true;
            }
            catch (Exception ex)
            {
                MessageBox.Show("พบข้อผิดพลาด: " + ex.Message, "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                statusLabel.Text = "เกิดข้อผิดพลาดในการดึงข้อมูล";
                startButton.Text = "เริ่มตรวจสอบสเปคเครื่อง";
                startButton.Enabled = true;
            }
        }

        private string CleanHardwareValue(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return "";
            string val = raw.Trim();
            string lower = val.ToLowerInvariant();
            if (lower == "to be filled by o.e.m." ||
                lower == "system product name" ||
                lower == "system manufacturer" ||
                lower == "default string" ||
                lower == "none" ||
                lower == "not specified" ||
                lower == "n/a" ||
                lower == "unknown")
            {
                return "";
            }
            return val;
        }

        private bool IsMeaningfulVersion(string version)
        {
            if (string.IsNullOrEmpty(version)) return false;
            string v = version.Trim();
            if (v.Length <= 3) return false;
            string lower = v.ToLowerInvariant();
            if (lower.StartsWith("rev") || lower.StartsWith("ver") || lower == "1.0" || lower == "01.00")
            {
                return false;
            }
            bool hasLetter = false;
            for (int i = 0; i < v.Length; i++)
            {
                if (char.IsLetter(v[i]))
                {
                    hasLetter = true;
                    break;
                }
            }
            return hasLetter;
        }

        private string BuildDeviceModel(string sysModel, string productVersion)
        {
            if (string.IsNullOrEmpty(sysModel) && string.IsNullOrEmpty(productVersion)) return "";
            if (string.IsNullOrEmpty(sysModel)) return productVersion;
            if (!IsMeaningfulVersion(productVersion)) return sysModel;

            if (sysModel.IndexOf(productVersion, StringComparison.OrdinalIgnoreCase) >= 0) return sysModel;
            if (productVersion.IndexOf(sysModel, StringComparison.OrdinalIgnoreCase) >= 0) return productVersion;

            return productVersion + " (" + sysModel + ")";
        }

        private bool IsLikelyInternalPanelHwId(string hwid)
        {
            if (string.IsNullOrEmpty(hwid)) return false;
            string upper = hwid.ToUpperInvariant();
            string[] internalPrefixes = new string[] {
                "LEN", "BOE", "AUO", "CMN", "LGD", "IVO", "SDC", "SHP", "CSO", "INX", "N15", "B15", "B14", "NV1", "LP1"
            };
            for (int i = 0; i < internalPrefixes.Length; i++)
            {
                if (upper.StartsWith(internalPrefixes[i])) return true;
            }
            return false;
        }

        private string GetMonitorInfo()
        {
            List<string> laptopMonitors = new List<string>();
            List<string> externalMonitors = new List<string>();
            HashSet<string> seenHwIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            // 1. ดึงประเภทการเชื่อมต่อจอเพื่อแยกจอแล็ปท็อป (LVDS / eDP / Internal) กับมอนิเตอร์
            Dictionary<string, bool> internalMap = new Dictionary<string, bool>(StringComparer.OrdinalIgnoreCase);
            try
            {
                ManagementObjectSearcher connSearcher = new ManagementObjectSearcher("root\\wmi", "SELECT InstanceName, VideoOutputTechnology FROM WmiMonitorConnectionParams");
                foreach (ManagementObject obj in connSearcher.Get())
                {
                    if (obj["InstanceName"] != null && obj["VideoOutputTechnology"] != null)
                    {
                        string inst = obj["InstanceName"].ToString();
                        long tech = Convert.ToInt64(obj["VideoOutputTechnology"]);
                        // 6 = LVDS, 11 = Internal DisplayPort (eDP), 0x80000000 = Internal
                        bool isInternal = (tech == 6 || tech == 11 || tech == 2147483648L || tech == -2147483648L);
                        internalMap[inst] = isInternal;
                    }
                }
            }
            catch { }

            // 2. อ่านข้อมูล EDID จาก WmiMonitorID (จอที่กำลัง Active อยู่)
            try
            {
                ManagementObjectSearcher searcher = new ManagementObjectSearcher("root\\wmi", "SELECT InstanceName, UserFriendlyName, ManufacturerName, ProductCodeID FROM WmiMonitorID");
                foreach (ManagementObject obj in searcher.Get())
                {
                    string inst = obj["InstanceName"] != null ? obj["InstanceName"].ToString() : "";
                    string friendly = DecodeUInt16Array(obj["UserFriendlyName"]);
                    string mfg = DecodeUInt16Array(obj["ManufacturerName"]);
                    string prod = DecodeUInt16Array(obj["ProductCodeID"]);
                    string hwid = ExtractMonitorHwId(inst);

                    if (string.IsNullOrEmpty(hwid) && (!string.IsNullOrEmpty(mfg) || !string.IsNullOrEmpty(prod)))
                    {
                        hwid = (mfg + prod).Trim();
                    }

                    string displayEntry = "";
                    if (!string.IsNullOrEmpty(friendly) && !string.IsNullOrEmpty(hwid) &&
                        friendly.IndexOf(hwid, StringComparison.OrdinalIgnoreCase) < 0)
                    {
                        displayEntry = friendly + " (" + hwid + ")";
                    }
                    else if (!string.IsNullOrEmpty(friendly))
                    {
                        displayEntry = friendly;
                    }
                    else if (!string.IsNullOrEmpty(hwid))
                    {
                        displayEntry = hwid;
                    }

                    if (string.IsNullOrEmpty(displayEntry)) continue;
                    if (!string.IsNullOrEmpty(hwid)) seenHwIds.Add(hwid);

                    bool isInternal = false;
                    if (internalMap.ContainsKey(inst))
                    {
                        isInternal = internalMap[inst];
                    }
                    else if (string.IsNullOrEmpty(friendly) && IsLikelyInternalPanelHwId(hwid))
                    {
                        isInternal = true;
                    }

                    if (isInternal)
                    {
                        string tagged = "จอแล็ปท็อป: " + displayEntry;
                        if (!laptopMonitors.Contains(tagged)) laptopMonitors.Add(tagged);
                    }
                    else
                    {
                        string tagged = "มอนิเตอร์: " + displayEntry;
                        if (!externalMonitors.Contains(tagged)) externalMonitors.Add(tagged);
                    }
                }
            }
            catch { }

            // 3. เสริมด้วย Win32_DesktopMonitor เพื่อจับจอแล็ปท็อปที่อาจถูกพับฝา/ปิดจออยู่ตอนสแกน
            try
            {
                ManagementObjectSearcher deskSearcher = new ManagementObjectSearcher("root\\cimv2", "SELECT PNPDeviceID FROM Win32_DesktopMonitor");
                foreach (ManagementObject obj in deskSearcher.Get())
                {
                    if (obj["PNPDeviceID"] == null) continue;
                    string pnp = obj["PNPDeviceID"].ToString().Trim();
                    if (string.IsNullOrEmpty(pnp) || pnp.IndexOf("PNP09FF", StringComparison.OrdinalIgnoreCase) >= 0) continue;

                    string hwid = ExtractMonitorHwId(pnp);
                    if (string.IsNullOrEmpty(hwid) || seenHwIds.Contains(hwid)) continue;

                    seenHwIds.Add(hwid);
                    if (IsLikelyInternalPanelHwId(hwid))
                    {
                        string tagged = "จอแล็ปท็อป: " + hwid;
                        if (!laptopMonitors.Contains(tagged)) laptopMonitors.Add(tagged);
                    }
                    else
                    {
                        string tagged = "มอนิเตอร์: " + hwid;
                        if (!externalMonitors.Contains(tagged)) externalMonitors.Add(tagged);
                    }
                }
            }
            catch { }

            List<string> combined = new List<string>();
            combined.AddRange(laptopMonitors);
            combined.AddRange(externalMonitors);
            return string.Join(" | ", combined);
        }

        private string GetSpecificFanInfo()
        {
            try
            {
                List<string> results = new List<string>();
                ManagementObjectSearcher searcher = new ManagementObjectSearcher("root\\cimv2", "SELECT Name FROM Win32_Fan");
                foreach (ManagementObject obj in searcher.Get())
                {
                    if (obj["Name"] == null) continue;
                    string val = obj["Name"].ToString().Trim();
                    string lower = val.ToLowerInvariant();
                    if (string.IsNullOrEmpty(val) ||
                        lower == "fan" ||
                        lower == "cooling fan" ||
                        lower == "system fan" ||
                        lower == "cpu fan")
                    {
                        continue;
                    }
                    if (!results.Contains(val)) results.Add(val);
                }
                return string.Join(" | ", results);
            }
            catch
            {
                return "";
            }
        }

        private string GetSpecificKeyboardInfo()
        {
            try
            {
                List<string> results = new List<string>();
                ManagementObjectSearcher searcher = new ManagementObjectSearcher("root\\cimv2", "SELECT Description FROM Win32_Keyboard");
                foreach (ManagementObject obj in searcher.Get())
                {
                    if (obj["Description"] == null) continue;
                    string val = obj["Description"].ToString().Trim();
                    string lower = val.ToLowerInvariant();
                    if (string.IsNullOrEmpty(val) ||
                        lower.Contains("standard ps/2") ||
                        lower.Contains("hid keyboard") ||
                        lower.Contains("usb input device") ||
                        lower.Contains("enhanced (101") ||
                        lower == "keyboard")
                    {
                        continue;
                    }
                    if (!results.Contains(val)) results.Add(val);
                }
                return string.Join(" | ", results);
            }
            catch
            {
                return "";
            }
        }

        private string GetSpecificSpeakerInfo()
        {
            // ลำโพงในตัวโน๊ตบุ๊คไม่มีชิปรหัสอะไหล่ใน WMI (Win32_SoundDevice จะคืนชื่อชิปเสียง เช่น Realtek Audio)
            // จึงปล่อยเป็นค่าว่างไว้ตามเงื่อนไข หากหาไม่เจอให้เป็นช่องว่าง
            return "";
        }

        private string ExtractMonitorHwId(string instanceName)
        {
            if (string.IsNullOrEmpty(instanceName)) return "";
            string[] parts = instanceName.Split('\\');
            if (parts.Length >= 2 && !string.IsNullOrEmpty(parts[1]))
            {
                return parts[1].Trim();
            }
            return instanceName.Trim();
        }

        private string DecodeUInt16Array(object raw)
        {
            if (raw == null) return "";
            ushort[] arr = raw as ushort[];
            if (arr == null) return "";
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < arr.Length; i++)
            {
                if (arr[i] == 0) break;
                if (arr[i] >= 32 && arr[i] <= 126)
                {
                    sb.Append((char)arr[i]);
                }
            }
            return sb.ToString().Trim();
        }

        private string GetWmiData(string query, string property, string scope = "root\\cimv2")
        {
            try
            {
                List<string> results = new List<string>();
                ManagementObjectSearcher searcher = new ManagementObjectSearcher(scope, query);
                foreach (ManagementObject queryObj in searcher.Get())
                {
                    if (queryObj[property] != null)
                    {
                        string val = queryObj[property].ToString().Trim();
                        if (!string.IsNullOrEmpty(val) && !results.Contains(val))
                        {
                            results.Add(val);
                        }
                    }
                }
                return string.Join(" | ", results);
            }
            catch
            {
                return "";
            }
        }

        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm());
        }
    }
}
