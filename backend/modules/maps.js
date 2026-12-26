const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const unzipper = require('unzipper');
const archiver = require('archiver');
const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');
const { isAuthenticated, isAdmin } = require('../middleware/auth');
const {
    updateIndex,
    mapsDir,
    modIconsDir,
    indexPath,
    logLogs,
    writeUser,
} = require('../database');
const { trackEvent } = require('./analytics');

const upload = multer({ dest: 'uploads/' });

// Load environment variables
require('dotenv').config({
    path: require('path').resolve(__dirname, '../../.env'),
});

// Check if a map has text components
async function ContainsText(map) {
    const parsedMap = JSON.parse(map);

    // Check if "texts" field exists and is an array
    if (!parsedMap.texts || !Array.isArray(parsedMap.texts)) {
        return [];
    }

    // Extract and return the "text" field from each text component
    return parsedMap.texts.map(textComponent => textComponent.textData.text);
}

function isValidHttpUrl(value) {
    try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

// Function to check if an image exists
async function imageExists(url) {
    if (!isValidHttpUrl(url)) {
        return false;
    }

    try {
        const response = await fetch(url);
        return response.ok;
    } catch (error) {
        console.error(`Failed to check image at ${url}: ${error}`);
        return false;
    }
}

async function compressPngImage(inputPath, outputPath) {
    await sharp(inputPath)
        .png({
            compressionLevel: 9,
            palette: true,
            quality: 80,
            effort: 10,
        })
        .toFile(outputPath);

    fs.writeFileSync(
        `${outputPath}.compressed`,
        JSON.stringify({ compressedAt: new Date().toISOString() }, null, 2),
    );
}

// Send the webhook
async function sendWebhook({ webhookUrl, webhookPayload, thumbnailUrl, fallbackThumbnailUrl }) {
    if (!isValidHttpUrl(webhookUrl)) {
        console.warn('Webhook URL is missing or invalid. Skipping webhook send.');
        return;
    }

    const imageAvailable = await imageExists(thumbnailUrl);

    if (!imageAvailable && isValidHttpUrl(fallbackThumbnailUrl)) {
        console.warn(`Thumbnail not found, using fallback image.`);
        webhookPayload.embeds[0].image.url = fallbackThumbnailUrl;
    }

    try {
        const response = await fetch(webhookUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(webhookPayload),
        });

        if (!response.ok) {
            console.error(
                `Webhook send failed: ${response.status} - ${response.statusText}`,
            );
        } else {
            console.log(`Webhook sent successfully.`);
        }
    } catch (error) {
        console.error(`Error sending webhook: ${error}`);
    }
}

router.get('/', (req, res) => {
    const maps = fs.existsSync(indexPath)
        ? JSON.parse(fs.readFileSync(indexPath))
        : [];

    const { developer, name, type, date } = req.query;
    let filteredMaps = maps;

    if (developer) {
        filteredMaps = filteredMaps.filter(map =>
            map.MapDeveloper.toLowerCase().includes(developer.toLowerCase()),
        );
    }
    if (name) {
        filteredMaps = filteredMaps.filter(map =>
            map.MapName.toLowerCase().includes(name.toLowerCase()),
        );
    }
    if (type) {
        filteredMaps = filteredMaps.filter(
            map => map.MapType.toLowerCase() === type.toLowerCase(),
        );
    }
    if (date) {
        filteredMaps = filteredMaps.filter(map => {
            const mapDate = new Date(map.DateCreated)
                .toISOString()
                .split('T')[0];
            return mapDate === date;
        });
    }

    res.json(filteredMaps);
});

function downloadMap(req, res) {
    const { mapid } = req.params;
    const mapFilePath = path.join(mapsDir, `${mapid}.zip`);

    if (fs.existsSync(mapFilePath)) {
        const indexData = fs.existsSync(indexPath)
            ? JSON.parse(fs.readFileSync(indexPath))
            : [];
        const map = indexData.find(map => map.MapUUID === mapid);

        if (map) {
            const mapName = map.MapName || 'download';
            const fileName = `${mapName}.zip`;

            res.download(mapFilePath, fileName, err => {
                if (err) {
                    console.error(err);
                    res.status(500).json({ message: 'Download failed' });
                } else {
                    if (!req.doNotIncreaseDownloadCounterFlag){
                        map.downloadCount = (map.downloadCount || 0) + 1;
                    }
                    fs.writeFileSync(
                        indexPath,
                        JSON.stringify(indexData, null, 2),
                    );
                    trackEvent('mapDownload');
                    logLogs('map_download', { mapUUID: mapid, increaseDownloadCounter: !req.doNotIncreaseDownloadCounterFlag });
                }
            });
        } else {
            res.status(404).json({ message: 'Map not found' });
        }
    } else {
        res.status(404).json({ message: 'Map not found' });
    }
}

router.get('/download/:mapid', (req, res) => {
    req.doNotIncreaseDownloadCounterFlag = false;
    downloadMap(req, res);
});

router.get('/download_butDoNotIncreaseCounter/:mapid', (req, res) => {
    req.doNotIncreaseDownloadCounterFlag = true;
    downloadMap(req, res);
});

router.get('/assets/mods/:uuid', (req, res) => {
    const { uuid } = req.params;
    const imagePath = path.join(modIconsDir, `${uuid}.png`);
    console.log(imagePath, modIconsDir, `${uuid}.png`, fs.existsSync(imagePath));
    const fallbackImagePath = path.join(
        __dirname,
        '../../assets/fallback/mod-icon.png',
    );

    const sourcePath = fs.existsSync(imagePath) ? imagePath : fallbackImagePath;
    console.log("sending", sourcePath);
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    res.sendFile(sourcePath);
});

router.post(
    '/upload',
    isAuthenticated,
    upload.single('map'),
    async (req, res) => {
        try {
            const extractedPath = path.join(__dirname, 'uploads', uuidv4());
            await fs
                .createReadStream(req.file.path)
                .pipe(unzipper.Extract({ path: extractedPath }))
                .promise();

            const metadataPath = path.join(extractedPath, 'MetaData.json');

            if (fs.existsSync(metadataPath)) {
                const metadata = JSON.parse(fs.readFileSync(metadataPath));
                const indexData = fs.existsSync(indexPath)
                    ? JSON.parse(fs.readFileSync(indexPath))
                    : [];

                if (indexData.some(map => map.MapUUID === metadata.MapUUID)) {
                    return res
                        .status(400)
                        .json({ message: 'Map already exists' });
                }

                // check if the map UUID is an int or if it's a string that can be converted to a valid int
                // (some maps that have been manually edited may have a string in their metadata's MapUUID)
                if(!(
                    (typeof metadata.MapUUID == "number" && Number.isInteger(metadata.MapUUID))
                 || (typeof metadata.MapUUID == "string" && !Number.isNaN(parseInt(metadata.MapUUID)))
                    )){
                    return res.status(400).json({ message: 'MetaData.json has an invalid `MapUUID` (it needs to be an integer, despite the name)' });
                }

                metadata.MapDeveloper = req.user.username;

                // Find and process the .boplmap file
                const files = await fs.promises.readdir(extractedPath);
                const boplmapFile = files.find(
                    file => path.extname(file).toLowerCase() === '.boplmap'
                );

                if (boplmapFile) {
                    const boplmapPath = path.join(extractedPath, boplmapFile);
                    const boplmapContent = fs.readFileSync(boplmapPath, 'utf-8');

                    // Run the ContainsText function on the boplmap content
                    ContainsText(boplmapContent).then(textList => {
                        if (textList.length > 0) {
                            console.log("Map contains text:\n" + textList.join("\n"));
                        }
                    });
                }

                // Check for .lua or .blua files
                const luaFiles = files.filter(
                    file =>
                        path.extname(file).toLowerCase() === '.lua' ||
                        path.extname(file).toLowerCase() === '.blua',
                );

                // Set LuaMap to true if there are Lua files
                metadata.LuaMap = luaFiles.length > 0;

                const mapFileName = `${metadata.MapUUID}.zip`;
                const mapStoragePath = path.join(mapsDir, mapFileName);
                const MapDescription = metadata.MapDescription || '';

                fs.renameSync(req.file.path, mapStoragePath);

                const pngFiles = files.filter(
                    file => path.extname(file).toLowerCase() === '.png',
                );
                
                let iconPng = pngFiles.find(
                    file => file === "MapIcon.png"
                );
                // if a non-square image gets chosen then the text below the image on the map's map card might get pushed up or down
                // but that's such a rare and minor edge case (notably this bug has presumably existed for the entire life time of
                // the website and yet looking at all of the icons for the maps on the main site, at time of writing, *none* of them
                // have this bug) that I don't think I can be bothered to fix it.
                // I either have to resize the image or do weird HTML shenanigans and honestly I just don't think it's worth the implementation effort.
                // if this extremely minor edge case has literally never come up ever while the site was in its prime I don't imagine it'll come up now
                // when the site is basically a ghost town.

                // wait that bug doesn't happen on the profile page for some reason?
                // whatever, either way my overall point still stands, I just don't think it's worth the implementation time to fix such a minor edge case.
                if (iconPng == undefined && pngFiles.length > 0)
                {
                    iconPng = pngFiles.toSorted()[0];
                }
                if (iconPng != undefined) {
                    const iconPath = path.join(extractedPath, iconPng);
                    const targetIconPath = path.join(
                        modIconsDir,
                        `${metadata.MapUUID}.png`,
                    );
                    await compressPngImage(iconPath, targetIconPath);
                }

                const outputZipPath = mapStoragePath.replace(
                    '.zip',
                    '_updated.zip',
                );
                const output = fs.createWriteStream(outputZipPath);
                const archive = archiver('zip');

                output.on('close', () => {
                    fs.renameSync(outputZipPath, mapStoragePath);
                });

                archive.pipe(output);

                for (const file of files) {
                    const filePath = path.join(extractedPath, file);
                    // don't strip out any png files after the map loader 1.2.0 update which added sprite support to the lua API.
                    // obviously removing an image from a map that uses custom images might break things.
                    // if (file !== pngFiles[0]) {
                        archive.file(filePath, { name: file });
                    // }
                }

                await archive.finalize();

                updateIndex(metadata);

                const user = req.user;
                user.uploadedMapUUIDs = user.uploadedMapUUIDs || [];
                user.uploadedMapUUIDs.push(metadata.MapUUID);
                writeUser(user.username, user);

                fs.rmSync(extractedPath, { recursive: true, force: true });

                logLogs('map_upload', { mapUUID: metadata.MapUUID });

                // Prepare and send the webhook
                const webhookUrl = process.env.WEBHOOK || '';
                const cdnBase = process.env.CDN || '';
                const thumbnailUrl = `${cdnBase}${metadata.MapUUID}`;
                const fallbackThumbnailUrl = `${cdnBase}placeholder`;

                // Role mention
                const roleMention = `<@&1298674559867818065>`;

                const webhookPayload = {
                    content: 'New map uploaded! ' + roleMention,
                    embeds: [
                        {
                            title: metadata.MapName || 'Unknown Map',
                            description: `${
                                MapDescription || 'No description available.'
                            }\n\nAuthor: ${
                                metadata.MapDeveloper || 'Unknown author.'
                            }`,
                            image: {
                                url: thumbnailUrl,
                            },
                            footer: {
                                // map IDs are 32 bit signed ints and not UUIDs but it's kinda too late to rename everything now.
                                text: `Made by abstractmelon with love - Map ID: (${metadata.MapUUID})`,
                            },
                        },
                    ],
                };

                // Call the function to send the webhook
                await sendWebhook({
                    webhookUrl,
                    webhookPayload,
                    thumbnailUrl,
                    fallbackThumbnailUrl,
                });

                res.json({ message: 'Map uploaded successfully' });
            } else {
                res.status(400).json({
                    message: 'MetaData.json not found in the uploaded map',
                });
            }
        } catch (err) {
            res.status(500).json({
                message: 'Upload failed',
                error: err.message,
            });
        }
    },
);

router.delete('/:mapUUID', isAuthenticated, isAdmin, (req, res) => {
    const mapFilePath = path.join(mapsDir, `${req.params.mapUUID}.zip`);

    if (fs.existsSync(mapFilePath)) {
        fs.unlinkSync(mapFilePath);

        const indexData = fs.existsSync(indexPath)
            ? JSON.parse(fs.readFileSync(indexPath))
            : [];
        const updatedIndex = indexData.filter(
            map => map.MapUUID !== req.params.mapUUID,
        );
        fs.writeFileSync(indexPath, JSON.stringify(updatedIndex, null, 2));

        res.json({ message: 'Map deleted successfully' });
    } else {
        res.status(404).json({ message: 'Map not found' });
    }
});

router.put('/:MapUUID', isAuthenticated, isAdmin, (req, res) => {
    const mapUUID = req.params.MapUUID;
    const updatedMapData = req.body;
    const indexData = fs.existsSync(indexPath)
        ? JSON.parse(fs.readFileSync(indexPath))
        : [];

    const mapIndex = indexData.findIndex(map => map.MapUUID === mapUUID);
    if (mapIndex === -1) {
        return res.status(404).json({ message: 'Map not found' });
    }

    indexData[mapIndex] = { ...indexData[mapIndex], ...updatedMapData };
    fs.writeFileSync(indexPath, JSON.stringify(indexData, null, 2));

    logLogs('Updated map', { mapUUID, updatedMapData });

    res.json({ message: 'Map updated successfully' });
});

module.exports = router;
