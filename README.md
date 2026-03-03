# 🔍 TPT Researcher

> Chrome Extension สำหรับ research ข้อมูลบน TeachersPayTeachers

## 📦 โครงสร้างโปรเจกต์

```
TPT EXTENSION RESEARCHER/
├── manifest.json              ← Manifest V3 config
├── icons/                     ← Extension icons (16/32/48/128)
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
├── src/
│   ├── background.js          ← Service Worker (storage, messages, export)
│   ├── content.js             ← Content Script (scraper, panel)
│   ├── content.css            ← Side panel styles
│   └── popup/
│       ├── popup.html         ← Popup UI
│       ├── popup.js           ← Popup logic
│       └── popup.css          ← Popup styles
└── README.md
```

## ✨ ฟีเจอร์

| Feature | Description |
|---------|-------------|
| 📥 **Page Scraping** | ดึงข้อมูล product, ราคา, rating, seller จากหน้า TPT |
| 📋 **Product Cards** | ดึงรายการสินค้าจากหน้า Browse/Search |
| 🏪 **Seller Tracking** | ดึงข้อมูล store/seller |
| 💾 **Save & Manage** | บันทึก products ที่น่าสนใจ |
| 📤 **Export CSV/JSON** | ส่งออกข้อมูลที่เก็บไว้ |
| 🔍 **Side Panel** | Research panel slide-out ด้านขวา + dim overlay |
| ⌨️ **Keyboard Shortcut** | `Ctrl+Shift+T` เปิด/ปิด panel |

## 🚀 วิธีติดตั้ง (Developer Mode)

1. เปิด Chrome → ไปที่ `chrome://extensions/`
2. เปิด **Developer mode** (มุมขวาบน)
3. คลิก **Load unpacked**
4. เลือกโฟลเดอร์ `TPT EXTENSION RESEARCHER`
5. เปิดเว็บ [teacherspayteachers.com](https://www.teacherspayteachers.com)

## ⚠️ หมายเหตุ

- CSS selectors ใน `content.js` อาจต้องอัปเดตตาม DOM จริงของ TPT
- ฟีเจอร์ scraping เป็นโครง skeleton — ต้อง inspect หน้า TPT จริงเพื่อ fine-tune selectors
- Extension นี้ใช้ Manifest V3 (Service Worker)

## 🛠 Development

```bash
# ไม่ต้อง build — โหลดตรงจากโฟลเดอร์ได้เลย
# แก้ไฟล์แล้วกด reload extension ที่ chrome://extensions/
```
