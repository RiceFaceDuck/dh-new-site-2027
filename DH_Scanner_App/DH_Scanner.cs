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

                // 0. ยี่ห้อและรุ่นเครื่อง (Brand & Model)
                string brand = CleanHardwareValue(GetWmiData("SELECT Manufacturer FROM Win32_ComputerSystem", "Manufacturer"));
                string sysModel = CleanHardwareValue(GetWmiData("SELECT Model FROM Win32_ComputerSystem", "Model"));
                string productVersion = CleanHardwareValue(GetWmiData("SELECT Version FROM Win32_ComputerSystemProduct", "Version"));
                string model = BuildDeviceModel(sysModel, productVersion);

                // 1. หน้าจอ (Monitor Panel - EDID + แยกจอโน๊ตบุ๊ค/จอนอก)
                string monitorId = GetMonitorInfo();

                // 2. แบตเตอรี่ (Battery)
                string battery = GetWmiData("SELECT Name FROM Win32_Battery", "Name");

                // 3. เมนบอร์ด (Motherboard - ตัด SerialNumber ออกเพื่อ PDPA)
                string board = CleanHardwareValue(GetWmiData("SELECT Product FROM Win32_BaseBoard", "Product"));

                // 4. ฮาร์ดดิสก์ (Disk)
                string disk = GetWmiData("SELECT Model FROM Win32_DiskDrive", "Model");

                // 5. แรม (RAM)
                string ramPart = GetWmiData("SELECT PartNumber FROM Win32_PhysicalMemory", "PartNumber");

                // Clean nulls
                brand = brand ?? "";
                model = model ?? "";
                monitorId = monitorId ?? "";
                battery = battery ?? "";
                board = board ?? "";
                disk = disk ?? "";
                ramPart = ramPart ?? "";

                // สร้าง Query String
                string queryParams = string.Format(
                    "?v={0}&brand={1}&model={2}&monitor={3}&battery={4}&board={5}&disk={6}&ram={7}",
                    Uri.EscapeDataString(ScannerVersion),
                    Uri.EscapeDataString(brand),
                    Uri.EscapeDataString(model),
                    Uri.EscapeDataString(monitorId),
                    Uri.EscapeDataString(battery),
                    Uri.EscapeDataString(board),
                    Uri.EscapeDataString(disk),
                    Uri.EscapeDataString(ramPart)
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
            // ต้องมีตัวอักษรภาษาอังกฤษอยู่ด้วย (เช่น IdeaPad 3 15ALC6, ThinkPad T14)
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

            // ถ้าชื่อซ้ำกันอยู่แล้ว ใช้ตัวที่ยาวกว่า
            if (sysModel.IndexOf(productVersion, StringComparison.OrdinalIgnoreCase) >= 0) return sysModel;
            if (productVersion.IndexOf(sysModel, StringComparison.OrdinalIgnoreCase) >= 0) return productVersion;

            // เช่น Lenovo: Version = "IdeaPad 3 15ALC6", Model = "82KU" -> "IdeaPad 3 15ALC6 (82KU)"
            return productVersion + " (" + sysModel + ")";
        }

        private string GetMonitorInfo()
        {
            try
            {
                // ดึงประเภทการเชื่อมต่อจอเพื่อแยกจอโน๊ตบุ๊ค (eDP/LVDS/Internal) กับจอนอก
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
                            // 6 = LVDS, 11 = Internal DisplayPort (eDP), 0x80000000 (2147483648) = Internal
                            bool isInternal = (tech == 6 || tech == 11 || tech == 2147483648L || tech == -2147483648L);
                            internalMap[inst] = isInternal;
                        }
                    }
                }
                catch { }

                List<string> internalMonitors = new List<string>();
                List<string> externalMonitors = new List<string>();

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

                    bool isInternal = false;
                    if (internalMap.ContainsKey(inst))
                    {
                        isInternal = internalMap[inst];
                    }

                    if (isInternal)
                    {
                        string tagged = "จอเครื่อง: " + displayEntry;
                        if (!internalMonitors.Contains(tagged)) internalMonitors.Add(tagged);
                    }
                    else
                    {
                        string tagged = (internalMap.Count > 0 ? "จอนอก: " : "") + displayEntry;
                        if (!externalMonitors.Contains(tagged)) externalMonitors.Add(tagged);
                    }
                }

                List<string> combined = new List<string>();
                combined.AddRange(internalMonitors);
                combined.AddRange(externalMonitors);

                if (combined.Count > 0)
                {
                    return string.Join(" | ", combined);
                }
            }
            catch { }

            // Fallback ถ้าอ่าน WmiMonitorID ไม่ได้
            return GetWmiData("SELECT PNPDeviceID FROM Win32_DesktopMonitor", "PNPDeviceID");
        }

        private string ExtractMonitorHwId(string instanceName)
        {
            if (string.IsNullOrEmpty(instanceName)) return "";
            // ตัวอย่าง: DISPLAY\LEN9056\4&12345678&0&UID265988_0 -> LEN9056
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
