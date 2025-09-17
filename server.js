const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const SNBTParser = require('./snbt-parser');

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Serve the main HTML file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// API endpoint to load quest folder
app.post('/api/load-quests', async (req, res) => {
    try {
        const { folderPath, language } = req.body;

        if (!folderPath) {
            return res.status(400).json({ error: 'Folder path is required' });
        }

        // Validate folder structure
        const questsPath = path.join(folderPath, 'quests');
        if (!fs.existsSync(questsPath)) {
            return res.status(400).json({ error: 'No "quests" folder found in the specified path' });
        }

        const chaptersPath = path.join(questsPath, 'chapters');
        if (!fs.existsSync(chaptersPath)) {
            return res.status(400).json({ error: 'No "chapters" folder found in quests directory' });
        }

        // Load quest data
        const result = await loadQuestData(questsPath, language);

        res.json({
            success: true,
            data: result.questData,
            availableLanguages: result.availableLanguages,
            folderPath: folderPath
        });

    } catch (error) {
        console.error('Error loading quests:', error);
        res.status(500).json({ error: error.message });
    }
});

// API endpoint to save quest data
app.post('/api/save-quests', async (req, res) => {
    try {
        const { folderPath, questData } = req.body;

        if (!folderPath || !questData) {
            return res.status(400).json({ error: 'Folder path and quest data are required' });
        }

        // Save quest data back to files
        await saveQuestData(folderPath, questData);

        res.json({ success: true, message: 'Quest data saved successfully' });

    } catch (error) {
        console.error('Error saving quests:', error);
        res.status(500).json({ error: error.message });
    }
});

// Function to load quest data from files
async function loadQuestData(questsPath, selectedLanguage) {
    const chaptersPath = path.join(questsPath, 'chapters');
    const chapterFiles = fs.readdirSync(chaptersPath).filter(file => file.endsWith('.snbt'));

    // Load localization data and get available languages
    const { localization, availableLanguages } = await loadLocalization(questsPath, selectedLanguage);

    const allQuests = [];

    for (const fileName of chapterFiles) {
        const filePath = path.join(chaptersPath, fileName);
        const chapterName = fileName.replace('.snbt', '');

        try {
            const fileContent = fs.readFileSync(filePath, 'utf8');
            const chapterData = parseSNBT(fileContent);

            if (chapterData.quests && Array.isArray(chapterData.quests)) {
                chapterData.quests.forEach(quest => {
                    // Get quest title - try 1.21.1+ format first, then fallback
                    const questKey = `quest.${quest.id}.title`;
                    let questTitle = localization[questKey] || quest.title || `Quest ${quest.id}`;

                    // If title is a localization key like {ftbquests.chapter.xyz.quest1.title},
                    // try to extract a readable name
                    if (questTitle.startsWith('{') && questTitle.endsWith('}')) {
                        const keyPath = questTitle.slice(1, -1); // Remove { }
                        // Try to get from localization, or create a fallback
                        questTitle = localization[keyPath] || createFallbackTitle(keyPath);
                    }

                    // Strip Minecraft formatting codes
                    questTitle = stripMinecraftFormatting(questTitle);

                    // Get localized chapter title (1.21.1+ format)
                    const chapterKey = `chapter.${chapterData.id}.title`;
                    let chapterTitle = localization[chapterKey] || chapterData.title || chapterName;

                    // Handle localization key format for chapter titles
                    if (chapterTitle && chapterTitle.startsWith('{') && chapterTitle.endsWith('}')) {
                        const keyPath = chapterTitle.slice(1, -1);
                        chapterTitle = localization[keyPath] || createFallbackTitle(keyPath);
                    }

                    // Strip Minecraft formatting codes
                    chapterTitle = stripMinecraftFormatting(chapterTitle);

                    allQuests.push({
                        chapter: chapterName,
                        chapterTitle: chapterTitle,
                        questId: quest.id || '',
                        title: questTitle,
                        subtitle: quest.subtitle || '',
                        x: quest.x || 0,
                        y: quest.y || 0,
                        size: quest.size || 1.0,
                        shape: quest.shape || chapterData.default_quest_shape || 'circle',
                        icon: quest.icon ? (typeof quest.icon === 'string' ? quest.icon : quest.icon.id || '') : '',
                        tasks: quest.tasks ? quest.tasks.length : 0,
                        rewards: quest.rewards ? quest.rewards.length : 0,
                        dependencies: quest.dependencies ? (Array.isArray(quest.dependencies) ? quest.dependencies.join(', ') : quest.dependencies) : '',
                        optional: quest.optional || false,
                        hideUntilDepsVisible: quest.hide_until_deps_visible || false
                    });
                });
            }
        } catch (error) {
            console.error(`Error parsing chapter file ${fileName}:`, error);
            throw new Error(`Failed to parse chapter file "${fileName}": ${error.message}`);
        }
    }

    return {
        questData: allQuests,
        availableLanguages
    };
}

// Function to load localization data
async function loadLocalization(questsPath, selectedLanguage) {
    const localization = {};
    const langPath = path.join(questsPath, 'lang');

    if (!fs.existsSync(langPath)) {
        console.log('No lang folder found, using default quest names');
        return { localization, availableLanguages: [] };
    }

    try {
        const langFiles = fs.readdirSync(langPath).filter(file => file.endsWith('.snbt'));
        const availableLanguages = langFiles.map(file => file.replace('.snbt', ''));

        // If a specific language is selected, load only that language
        if (selectedLanguage && availableLanguages.includes(selectedLanguage)) {
            const filePath = path.join(langPath, `${selectedLanguage}.snbt`);
            const fileContent = fs.readFileSync(filePath, 'utf8');
            const langData = parseSNBT(fileContent);
            Object.assign(localization, langData);
            console.log(`Loaded ${selectedLanguage} localization with ${Object.keys(localization).length} entries`);
        } else {
            // Load default language (en_us) or first available language
            const defaultLang = availableLanguages.includes('en_us') ? 'en_us' : availableLanguages[0];
            if (defaultLang) {
                const filePath = path.join(langPath, `${defaultLang}.snbt`);
                const fileContent = fs.readFileSync(filePath, 'utf8');
                const langData = parseSNBT(fileContent);
                Object.assign(localization, langData);
                console.log(`Loaded default ${defaultLang} localization with ${Object.keys(localization).length} entries`);
            }
        }

        return { localization, availableLanguages };
    } catch (error) {
        console.error('Error loading localization:', error);
        return { localization, availableLanguages: [] };
    }
}

// Function to strip Minecraft formatting codes
function stripMinecraftFormatting(text) {
    if (typeof text !== 'string') return text;

    // Remove Minecraft color codes (&a, &r, &6, etc.)
    return text.replace(/&[0-9a-fk-or]/gi, '');
}

// Function to create a fallback title from localization keys
function createFallbackTitle(keyPath) {
    // Convert "ftbquests.chapter.attack_of_the_drones.quest9.title"
    // to something like "Attack Of The Drones - Quest 9"

    const parts = keyPath.split('.');
    if (parts.length >= 4 && parts[0] === 'ftbquests' && parts[1] === 'chapter') {
        const chapterName = parts[2];
        const questName = parts[3];

        // Convert underscores to spaces and title case
        const formattedChapter = chapterName.replace(/_/g, ' ')
            .replace(/\b\w/g, l => l.toUpperCase());

        const formattedQuest = questName.replace(/quest(\d+)/, 'Quest $1')
            .replace(/\b\w/g, l => l.toUpperCase());

        return `${formattedChapter} - ${formattedQuest}`;
    }

    // Fallback: just clean up the key
    return keyPath.replace(/[{}]/g, '').replace(/_/g, ' ').replace(/\./g, ' ');
}

// Function to save quest data back to files
async function saveQuestData(folderPath, questData) {
    // Group quests by chapter
    const questsByChapter = {};
    questData.forEach(quest => {
        if (!questsByChapter[quest.chapter]) {
            questsByChapter[quest.chapter] = [];
        }
        questsByChapter[quest.chapter].push(quest);
    });

    // Save each chapter file
    for (const [chapterName, quests] of Object.entries(questsByChapter)) {
        const filePath = path.join(folderPath, 'quests', 'chapters', `${chapterName}.snbt`);

        // Read existing file to preserve structure
        const existingContent = fs.readFileSync(filePath, 'utf8');
        const existingData = parseSNBT(existingContent);

        // Update quest data while preserving other properties
        if (existingData.quests) {
            existingData.quests.forEach((existingQuest, index) => {
                const updatedQuest = quests.find(q => q.questId === existingQuest.id);
                if (updatedQuest) {
                    existingQuest.x = parseFloat(updatedQuest.x);
                    existingQuest.y = parseFloat(updatedQuest.y);
                    existingQuest.size = parseFloat(updatedQuest.size);
                    existingQuest.optional = updatedQuest.optional;
                    existingQuest.hide_until_deps_visible = updatedQuest.hideUntilDepsVisible;

                    if (updatedQuest.title) existingQuest.title = updatedQuest.title;
                    if (updatedQuest.subtitle) existingQuest.subtitle = updatedQuest.subtitle;
                }
            });
        }

        // Convert back to SNBT and save
        const snbtContent = stringifySNBT(existingData);
        fs.writeFileSync(filePath, snbtContent, 'utf8');
    }
}

// SNBT parsing functions using our custom parser
console.log('Loading SNBTParser...');
const parser = new SNBTParser();
console.log('SNBTParser loaded successfully');

function parseSNBT(content) {
    try {
        console.log('parseSNBT called with content length:', content.length);
        const result = parser.parse(content);
        console.log('parseSNBT successful');
        return result;
    } catch (error) {
        console.error('parseSNBT error:', error.message);
        throw new Error(`Failed to parse SNBT: ${error.message}`);
    }
}

function stringifySNBT(data) {
    try {
        return parser.stringify(data);
    } catch (error) {
        throw new Error(`Failed to stringify SNBT: ${error.message}`);
    }
}

// Start server
app.listen(PORT, () => {
    console.log(`FTB Quests Helper server running at http://localhost:${PORT}`);
});