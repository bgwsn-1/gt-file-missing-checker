const fs = require('fs');
const path = require('path');
const https = require('https');

function getProtonHash(buffer) {
    let hash = 0x55555555;
    for (let i = 0; i < buffer.length; i++) {
        hash = (((hash >>> 27) + (hash << 5) + buffer[i]) & 0xFFFFFFFF) >>> 0;
    }
    return hash;
}

const KEY = "PBG892FXX982ABC*";
function decryptName(buffer, itemId) {
    let name = "";
    for (let i = 0; i < buffer.length; i++) {
        name += String.fromCharCode(buffer[i] ^ KEY.charCodeAt((i + itemId) % KEY.length));
    }
    return name;
}

class BufferReader {
    constructor(buffer) {
        this.buf = buffer;
        this.pos = 0;
    }

    uint8() {
        const val = this.buf.readUInt8(this.pos);
        this.pos += 1;
        return val;
    }

    int8() {
        const val = this.buf.readInt8(this.pos);
        this.pos += 1;
        return val;
    }

    uint16() {
        const val = this.buf.readUInt16LE(this.pos);
        this.pos += 2;
        return val;
    }

    int16() {
        const val = this.buf.readInt16LE(this.pos);
        this.pos += 2;
        return val;
    }

    uint32() {
        const val = this.buf.readUInt32LE(this.pos);
        this.pos += 4;
        return val;
    }

    int32() {
        const val = this.buf.readInt32LE(this.pos);
        this.pos += 4;
        return val;
    }

    bytes(len) {
        const val = this.buf.subarray(this.pos, this.pos + len);
        this.pos += len;
        return val;
    }

    string() {
        const len = this.uint16();
        const strBytes = this.bytes(len);
        return strBytes.toString('latin1');
    }
}

function readItem(r, version) {
    const item = {};
    item.itemId = r.int32();
    item.editableType = r.uint8();
    item.itemCategory = r.uint8();
    item.actionType = r.uint8();
    item.hitSoundType = r.uint8();

    const nameLen = r.uint16();
    const encryptedName = r.bytes(nameLen);
    item.name = decryptName(encryptedName, item.itemId);

    item.texture = r.string();
    item.textureHash = r.uint32();
    item.itemKind = r.uint8();
    item.val1 = r.uint32();
    item.textureX = r.uint8();
    item.textureY = r.uint8();
    item.spreadType = r.uint8();
    item.isStripeyWallpaper = r.uint8();
    item.collisionType = r.uint8();
    item.breakHits = r.uint8();
    item.dropChance = r.uint32();
    item.clothingType = r.uint8();
    item.rarity = r.uint16();
    item.maxAmount = r.uint8();
    item.extraFile = r.string();
    item.extraFileHash = r.uint32();
    item.base_weather = r.uint32();
    item.petName = r.string();
    item.petPrefix = r.string();
    item.petSuffix = r.string();
    item.petAbility = r.string();
    item.seedBase = r.uint8();
    item.seedOverlay = r.uint8();
    item.treeBase = r.uint8();
    item.treeLeaves = r.uint8();
    item.seedColor = r.uint32();
    item.seedOverlayColor = r.uint32();
    item.dummy = r.bytes(4);
    item.growTime = r.int32();
    item.val2 = r.uint16();
    item.isRayman = r.uint16();
    item.extraOptions = r.string();
    item.texture2 = r.string();
    item.extraOptions2 = r.string();
    item.dummy80 = r.bytes(80);

    if (version >= 11) {
        item.punchOptions = r.string();
    }
    if (version >= 12) {
        item.version12Data = r.bytes(13);
    }
    if (version >= 13) {
        item.version13Data = r.bytes(4);
    }
    if (version >= 14) {
        item.version14Data = r.bytes(4);
    }
    if (version >= 15) {
        item.version15Data = r.bytes(25);
        item.version15String = r.string();
    }
    if (version >= 16) {
        item.version16String = r.string();
    }
    if (version >= 17) {
        item.version17Data = r.bytes(4);
    }
    if (version >= 18) {
        item.version18Data = r.bytes(4);
    }
    if (version >= 19) {
        item.version19Data = r.bytes(9);
    }
    if (version >= 21) {
        item.version21Data = r.bytes(2);
    }
    if (version >= 22) {
        item.description = r.string();
    }
    if (version >= 23) {
        item.version23Data = r.bytes(4);
    }
    if (version >= 24) {
        item.version24Data = r.bytes(1);
    }
    if (version >= 25) {
        item.version25String = r.string();
        item.version25Data = r.bytes(4);
    }
    if (version >= 26) {
        item.version26Data = r.bytes(1);
    }
    return item;
}

const resolvedPathsCache = new Map();

function resolveCachePath(cacheDir, filePath) {
    if (!filePath) return null;
    if (resolvedPathsCache.has(filePath)) {
        return resolvedPathsCache.get(filePath);
    }
    const normalizedPath = filePath.replace(/\\/g, '/');
    const possiblePaths = [
        path.join(cacheDir, normalizedPath),
        path.join(cacheDir, 'game', normalizedPath),
        path.join(cacheDir, normalizedPath.replace(/^game\//i, '')),
    ];
    for (const p of possiblePaths) {
        if (fs.existsSync(p)) {
            try {
                if (fs.statSync(p).isFile()) {
                    resolvedPathsCache.set(filePath, p);
                    return p;
                }
            } catch (e) { }
        }
    }
    resolvedPathsCache.set(filePath, null);
    return null;
}

function downloadFromCDN(url, destPath) {
    return new Promise((resolve) => {
        const dir = path.dirname(destPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        const file = fs.createWriteStream(destPath);
        https.get(url, (res) => {
            if (res.statusCode === 200) {
                res.pipe(file);
                file.on('finish', () => {
                    file.close();
                    resolve(true);
                });
            } else {
                file.close();
                fs.unlinkSync(destPath);
                resolve(false);
            }
        }).on('error', () => {
            file.close();
            if (fs.existsSync(destPath)) {
                fs.unlinkSync(destPath);
            }
            resolve(false);
        });
    });
}

async function tryDownloadAsset(cacheDir, relativePath) {
    const normalized = relativePath.replace(/\\/g, '/');
    const cdnBase = "https://ubistatic-a.akamaihd.net/0098/010620263/cache/";
    
    const possibleTargets = [];
    possibleTargets.push({
        url: cdnBase + normalized,
        local: path.join(cacheDir, normalized)
    });
    
    if (!normalized.startsWith('game/')) {
        possibleTargets.push({
            url: cdnBase + 'game/' + normalized,
            local: path.join(cacheDir, 'game', normalized)
        });
    } else {
        possibleTargets.push({
            url: cdnBase + normalized.replace(/^game\//i, ''),
            local: path.join(cacheDir, normalized.replace(/^game\//i, ''))
        });
    }

    for (const target of possibleTargets) {
        const success = await downloadFromCDN(target.url, target.local);
        if (success) {
            return target.local;
        }
    }
    return null;
}

async function runChecker() {
    const cacheDir = path.join(__dirname, 'cache');
    let itemsDatPath = path.join(__dirname, 'items.dat');
    const missingLogPath = path.join(__dirname, 'missing_files.txt');

    if (!fs.existsSync(itemsDatPath)) {
        itemsDatPath = path.join(cacheDir, 'items.dat');
    }

    if (!fs.existsSync(itemsDatPath)) {
        console.error(`Error: items.dat not found!`);
        process.exit(1);
    }

    console.log(`Loading items.dat from: ${itemsDatPath}`);
    const data = fs.readFileSync(itemsDatPath);
    const reader = new BufferReader(data);

    const version = reader.uint16();
    const itemCount = reader.int32();
    console.log(`items.dat Version: ${version}`);
    console.log(`Total Items: ${itemCount}`);

    const items = [];
    for (let i = 0; i < itemCount; i++) {
        items.push(readItem(reader, version));
    }

    console.log("\nChecking for missing files...");
    const missingTextures = [];
    const missingExtraFiles = [];
    const missingList = [];
    let downloadedCount = 0;

    for (const item of items) {
        if (item.texture && item.texture.trim() !== "") {
            let resolvedPath = resolveCachePath(cacheDir, item.texture);
            if (!resolvedPath) {
                console.log(`[Missing] Item ID ${item.itemId} (${item.name}): texture '${item.texture}' is missing. Attempting CDN download...`);
                const downloadPath = await tryDownloadAsset(cacheDir, item.texture);
                if (downloadPath) {
                    console.log(`[Fixed] Downloaded '${item.texture}' from CDN and saved locally.`);
                    downloadedCount++;
                    resolvedPathsCache.set(item.texture, downloadPath);
                } else {
                    missingTextures.push({ itemId: item.itemId, name: item.name, file: item.texture });
                    missingList.push(`[Custom Texture Missing] Item ID ${item.itemId} (${item.name}): custom texture file '${item.texture}' not found on server or CDN`);
                    console.log(`[Custom Missing] Item ID ${item.itemId} (${item.name}): custom texture '${item.texture}' is missing.`);
                }
            }
        }
        if (item.extraFile && item.extraFile.trim() !== "") {
            let resolvedPath = resolveCachePath(cacheDir, item.extraFile);
            if (!resolvedPath) {
                console.log(`[Missing] Item ID ${item.itemId} (${item.name}): extraFile '${item.extraFile}' is missing. Attempting CDN download...`);
                const downloadPath = await tryDownloadAsset(cacheDir, item.extraFile);
                if (downloadPath) {
                    console.log(`[Fixed] Downloaded '${item.extraFile}' from CDN and saved locally.`);
                    downloadedCount++;
                    resolvedPathsCache.set(item.extraFile, downloadPath);
                } else {
                    missingExtraFiles.push({ itemId: item.itemId, name: item.name, file: item.extraFile });
                    missingList.push(`[Custom Extra Missing] Item ID ${item.itemId} (${item.name}): custom extra file '${item.extraFile}' not found on server or CDN`);
                    console.log(`[Custom Missing] Item ID ${item.itemId} (${item.name}): custom extra file '${item.extraFile}' is missing.`);
                }
            }
        }
    }

    console.log(`\nScan finished:`);
    console.log(`- Downloaded/Fixed from CDN: ${downloadedCount}`);
    console.log(`- Missing custom textures: ${missingTextures.length}`);
    console.log(`- Missing custom extra files: ${missingExtraFiles.length}`);
    console.log(`- Total missing custom files: ${missingTextures.length + missingExtraFiles.length}`);

    if (missingList.length > 0) {
        fs.writeFileSync(missingLogPath, missingList.join('\n') + '\n');
        console.log(`Missing custom files list written to: ${missingLogPath}`);
    } else {
        fs.writeFileSync(missingLogPath, "No missing custom files found.\n");
        console.log("No missing custom files found.");
    }
}

runChecker();
