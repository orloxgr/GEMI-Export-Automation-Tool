# GEMI Export Automation Tool

An advanced Tampermonkey script designed to automate data extraction from the Greek Business Registry (GEMI) portal.

## 🚀 Features
- **Filter Automation:** Automatically sets "Active" status and "Non-Suspended" filters.
- **Bulk Search:** Paste a list of Postal Codes (TKs) to process them sequentially.
- **Auto-Pagination:** Navigates through all results pages automatically.
- **Excel-Ready Export:** Downloads results as a UTF-8 CSV with Greek character support.

## 🛠 Installation
1. Install the [Tampermonkey](https://www.tampermonkey.net/) extension for your browser.
2. Click [here](https://github.com/orloxgr/GEMI-Export-Automation-Tool/raw/refs/heads/main/gemi-exporter.user.js) to install the script.
3. Navigate to [publicity.businessportal.gr](https://publicity.businessportal.gr/).

## 📖 How to Use
1. Open the GEMI portal.
2. A black panel will appear in the top right corner.
3. Paste your target TKs (one per line) into the text area.
4. Set your desired delay (default is 2 seconds to avoid rate limiting).
5. Click **Start**.
6. Once finished, click **Export CSV**.

## ⚖️ License
Distributed under the MIT License. Use responsibly and in accordance with the website's Terms of Service.
