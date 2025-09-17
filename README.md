# FTB Quests Helper

A modern web-based tool for viewing and managing FTB (Feed The Beast) Quest data with support for multiple languages and an intuitive interface.

## Features

- 🌐 **Web-based Interface** - Modern, responsive design that works in any browser
- 📚 **Chapter Organization** - Collapsible chapters with quest cards for easy navigation
- 🌍 **Multi-language Support** - Switch between available language packs (English, German, Spanish, Portuguese, etc.)
- 🎨 **Clean Formatting** - Automatically strips Minecraft color codes for readable text
- 📝 **SNBT Parser** - Custom parser that handles real-world FTB Quest files including:
  - Scientific notation numbers (`1E-15d`)
  - All numeric type suffixes (`b`, `s`, `l`, `f`, `d`)
  - Single and double quoted strings
  - Typed arrays (`[B;...]`, `[I;...]`, `[L;...]`)
  - Comma-optional formatting
- 🔍 **Quest Filtering** - Filter quests by chapter
- 💾 **Quest Editing** - View quest details including position, dependencies, and metadata

## Screenshots

*Screenshots coming soon*

## Installation

### Prerequisites
- Node.js 14+ installed
- npm package manager

### Setup
1. Clone the repository:
   ```bash
   git clone https://github.com/Thaonnor/ftbquesthelper.git
   cd ftbquesthelper
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the server:
   ```bash
   npm start
   ```

4. Open your browser and go to: `http://localhost:3001`

## Usage

1. **Open Quest Folder**: Click "Open Quest Folder" and select your FTB Quests directory
   - Usually located at: `[minecraft_instance]/config/ftbquests`

2. **Browse Quests**:
   - Click chapter headers to expand/collapse quest lists
   - Use the chapter dropdown to filter to specific chapters
   - Use the language dropdown to switch between available languages

3. **View Quest Details**: Click on quest cards to see quest information including:
   - Quest title and description
   - Position coordinates
   - Dependencies
   - Task and reward counts
   - Optional quest status

## Supported Versions

- ✅ **Minecraft 1.21.1+** - Full support with language files
- ✅ **Minecraft 1.20.1** - Supported with fallback title generation

## File Structure

```
ftbquesthelper/
├── public/           # Frontend files
│   ├── index.html   # Main HTML interface
│   ├── styles.css   # Styling
│   └── app.js       # Frontend JavaScript
├── server.js        # Express server
├── snbt-parser.js   # Custom SNBT parser
├── package.json     # Node.js dependencies
└── README.md        # This file
```

## API Endpoints

- `POST /api/load-quests` - Load quest data from a folder
  - Body: `{ folderPath: string, language?: string }`
  - Returns: Quest data and available languages

- `POST /api/save-quests` - Save modified quest data
  - Body: `{ folderPath: string, questData: object[] }`

## Technical Details

### SNBT Parser
The custom SNBT (Stringified NBT) parser handles the complex format used by FTB Quests, including:
- Minecraft-specific number suffixes
- Scientific notation
- Flexible comma usage
- Multiple quote types
- Complex nested structures

### Localization
Supports FTB Quests localization system:
- Loads language files from `quests/lang/` directory
- Maps quest IDs to localized titles
- Fallback to readable names when localization is unavailable

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Make your changes
4. Test with real FTB Quest files
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Acknowledgments

- FTB Team for creating the FTB Quests mod
- Minecraft community for SNBT format documentation
- Contributors and testers

## Support

If you encounter issues:
1. Check that your quest folder structure is correct
2. Ensure you have the latest version
3. Report bugs on the GitHub Issues page

---

**Note**: This tool is for viewing and light editing of FTB Quest data. For complex quest creation and modification, use the in-game FTB Quests interface.