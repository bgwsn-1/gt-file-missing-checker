# Growtopia `items.dat` Asset Missing Checker

A lightweight Node.js utility to check, verify, and automatically download missing game assets (textures and extra files) defined in a Growtopia `items.dat` file. It parses the item database, decrypts item names, looks for referenced assets locally, and attempts to fetch missing official assets from the Akamai CDN. Any remaining unresolved files (typically custom textures or items) are logged for manual review.

---

## 🚀 Features

- **`items.dat` Parsing**: Decodes the binary format of `items.dat` (supports up to schema version 26).
- **Name Decryption**: Automatically decrypts XOR-encrypted item names using the standard key (`PBG892FXX982ABC*`).
- **Path Resolution**: Smart local lookup checking nested path patterns (e.g., `cache/`, `cache/game/`, etc.).
- **CDN Downloader**: Automatically downloads missing official assets from the Growtopia CDN to your local cache.
- **Custom Asset Identifier**: Detects and logs custom assets that are missing locally and do not exist on the official CDN.
- **Log Report**: Outputs a summary of missing custom assets to `missing_files.txt`.

---

## 🛠 Prerequisites

- [Node.js](https://nodejs.org/) (v16 or higher recommended)
- Internet connection (for fetching missing assets from CDN)

---

## 📂 Project Structure

```text
checkfilemissing/
├── cache/                  # Store downloaded and local assets (.rttex, etc.)
├── items.dat               # Your Growtopia items database (put it here)
├── missing_checker.js      # The checker script
├── missing_files.txt       # Output log containing unresolved custom assets
└── README.md               # This documentation
```

---

## ⚙️ How to Use

1. **Place `items.dat`**:
   Put the `items.dat` file you want to check in the root of this folder (or inside the `cache/` directory).

2. **Run the Script**:
   Open a terminal in this directory and execute the script:
   ```bash
   node missing_checker.js
   ```

3. **Check the Output**:
   - The console will display real-time progress: parsing statistics, CDN download attempts, and missing custom files.
   - Once completed, check the generated `missing_files.txt` for a list of missing custom assets that need to be manually supplied.

---

## 🧠 How it Works Under the Hood

### 1. XOR Decryption
The checker decrypts the item names using a standard XOR routine:
```javascript
nameChar ^ KEY[ (index + itemId) % KEY_LEN ]
```

### 2. Path Mapping
When checking an asset path (e.g., `interface/large/btn_play.rttex`), the script checks these paths under `cache/` in order:
1. `cache/interface/large/btn_play.rttex`
2. `cache/game/interface/large/btn_play.rttex`
3. `cache/interface/large/btn_play.rttex` (fallback)

### 3. CDN Fallback
If the file is not found locally, the script attempts to download it from:
`https://ubistatic-a.akamaihd.net/0098/010620263/cache/[filepath]`

If both checks fail, it is flagged as a **custom missing asset** and written to `missing_files.txt`.
