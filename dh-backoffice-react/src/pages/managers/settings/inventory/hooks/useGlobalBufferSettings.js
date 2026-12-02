import { useState, useEffect } from 'react';
import { auth } from '../../../../../firebase/config';
import { bufferService } from '../../../../../firebase/bufferService';
import toast from 'react-hot-toast';

export function useGlobalBufferSettings() {
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [changesDiff, setChangesDiff] = useState([]);
    const [originalConfig, setOriginalConfig] = useState(null);
    const [inventoryConfig, setInventoryConfig] = useState({
        defaultBufferStock: 2,
        enableBillingStockSync: false
    });

    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            try {
                const data = await bufferService.getBufferConfig();
                if (data) {
                    const normalized = {
                        ...data,
                        defaultBufferStock: data.defaultBufferStock ?? 2,
                        enableBillingStockSync: Boolean(data.enableBillingStockSync === true)
                    };
                    setInventoryConfig(normalized);
                    setOriginalConfig(normalized);
                }
            } catch (error) {
                console.error("🔥 Error:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, []);

    const handlePreSave = () => {
        const changes = [];
        if (originalConfig) {
            if (Number(inventoryConfig.defaultBufferStock) !== Number(originalConfig.defaultBufferStock)) {
                changes.push({ label: 'ค่าบัฟเฟอร์สต็อกพื้นฐาน (Global Buffer)', oldVal: originalConfig.defaultBufferStock, newVal: inventoryConfig.defaultBufferStock });
            }
            if (Boolean(inventoryConfig.enableBillingStockSync) !== Boolean(originalConfig.enableBillingStockSync)) {
                changes.push({
                    label: 'ตัด/คืนสต็อกอัตโนมัติตอนเปิดบิล',
                    oldVal: originalConfig.enableBillingStockSync ? 'เปิดใช้งาน' : 'พักระบบ (ปิด)',
                    newVal: inventoryConfig.enableBillingStockSync ? 'เปิดใช้งาน' : 'พักระบบ (ปิด)'
                });
            }
        }
        setChangesDiff(changes);
        setIsModalOpen(true);
    };

    const handleSave = async () => {
        setIsSaving(true);
        const uid = auth.currentUser?.uid;

        try {
            const buffer = Number(inventoryConfig.defaultBufferStock);
            if (buffer < 0) throw new Error("บัฟเฟอร์สต็อกห้ามติดลบ");
            const enableStockSync = Boolean(inventoryConfig.enableBillingStockSync);

            const diffMsg = changesDiff.map(c => `${c.label}: ${c.oldVal}->${c.newVal}`).join(', ');
            
            const res = await bufferService.updateBufferConfig(buffer, diffMsg, uid, enableStockSync);
            if (res.success) {
                toast.success("บันทึกการตั้งค่าคลังสินค้าสำเร็จเรียบร้อย");
                setOriginalConfig({
                    ...inventoryConfig,
                    defaultBufferStock: buffer,
                    enableBillingStockSync: enableStockSync
                });
                setIsModalOpen(false);
            } else {
                throw new Error(res.message);
            }
        } catch (error) {
            console.error("🔥 Error:", error);
            toast.error(`เกิดข้อผิดพลาด: ${error.message}`);
        } finally {
            setIsSaving(false);
        }
    };

    return {
        isLoading,
        isSaving,
        isModalOpen,
        setIsModalOpen,
        changesDiff,
        inventoryConfig,
        setInventoryConfig,
        handlePreSave,
        handleSave
    };
}
