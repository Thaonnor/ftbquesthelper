/**
 * SNBT (Stringified NBT) Parser for JavaScript
 * Converts SNBT format to JavaScript objects and back
 */

class SNBTParser {
    constructor() {
        this.position = 0;
        this.text = '';
        this.isParsingKey = false;
    }

    /**
     * Parse SNBT text into a JavaScript object
     * @param {string} text - SNBT formatted text
     * @returns {object} Parsed JavaScript object
     */
    parse(text) {
        this.text = text.trim();
        this.position = 0;

        if (!this.text) {
            throw new Error('Empty input text');
        }

        return this.parseValue();
    }

    /**
     * Parse any value (compound, array, primitive)
     */
    parseValue() {
        this.skipWhitespace();

        if (this.position >= this.text.length) {
            throw new Error('Unexpected end of input');
        }

        const char = this.text[this.position];

        if (char === '{') {
            return this.parseCompound();
        } else if (char === '[') {
            return this.parseArray();
        } else if (char === '"' || char === "'") {
            return this.parseQuotedString();
        } else if (char === '-' || (char >= '0' && char <= '9')) {
            return this.parseNumber();
        } else if ((this.text.substring(this.position, this.position + 4).toLowerCase() === 'true' &&
                   (this.position + 4 >= this.text.length || /[\s,}\]]/.test(this.text[this.position + 4]))) ||
                  (this.text.substring(this.position, this.position + 5).toLowerCase() === 'false' &&
                   (this.position + 5 >= this.text.length || /[\s,}\]]/.test(this.text[this.position + 5])))) {
            return this.parseBoolean();
        } else {
            // Unquoted string/identifier
            return this.parseUnquotedString();
        }
    }

    /**
     * Parse compound object { key: value, ... }
     */
    parseCompound() {
        const result = {};
        this.skipWhitespace();

        if (this.position >= this.text.length || this.text[this.position] !== '{') {
            throw new Error(`Expected '{' at position ${this.position}`);
        }

        this.position++; // Skip '{'
        this.skipWhitespace();

        // Handle empty compound
        if (this.position < this.text.length && this.text[this.position] === '}') {
            this.position++;
            return result;
        }

        while (this.position < this.text.length && this.text[this.position] !== '}') {
            // Parse key
            this.isParsingKey = true;
            const key = this.parseKey();
            this.isParsingKey = false;
            this.skipWhitespace();

            // Expect ':'
            if (this.position >= this.text.length || this.text[this.position] !== ':') {
                throw new Error(`Expected ':' after key '${key}' at position ${this.position}`);
            }
            this.position++; // Skip ':'
            this.skipWhitespace();

            // Parse value
            const value = this.parseValue();
            result[key] = value;

            this.skipWhitespace();

            // Handle comma or end of compound
            // In SNBT, commas are optional when items are on separate lines
            if (this.position < this.text.length && this.text[this.position] === ',') {
                this.position++; // Skip ','
                this.skipWhitespace();
            } else if (this.position < this.text.length && this.text[this.position] === '}') {
                break;
            } else {
                // If we don't have a comma or closing brace, skip whitespace and continue
                // This handles newline-separated items without commas
                this.skipWhitespace();
                if (this.position < this.text.length && this.text[this.position] === '}') {
                    break;
                }
            }
        }

        if (this.position >= this.text.length || this.text[this.position] !== '}') {
            throw new Error(`Expected '}' at end of compound at position ${this.position}`);
        }

        this.position++; // Skip '}'
        return result;
    }

    /**
     * Parse array [ value1, value2, ... ]
     */
    parseArray() {
        const result = [];
        this.skipWhitespace();

        if (this.position >= this.text.length || this.text[this.position] !== '[') {
            throw new Error(`Expected '[' at position ${this.position}`);
        }

        this.position++; // Skip '['
        this.skipWhitespace();

        // Check for typed arrays: [B;...], [I;...], [L;...]
        let arrayType = null;
        if (this.position + 2 < this.text.length && this.text[this.position + 1] === ';') {
            const typeChar = this.text[this.position].toUpperCase();
            if (typeChar === 'B' || typeChar === 'I' || typeChar === 'L') {
                arrayType = typeChar;
                this.position += 2; // Skip 'B;', 'I;', or 'L;'
                this.skipWhitespace();
            }
        }

        // Handle empty array
        if (this.position < this.text.length && this.text[this.position] === ']') {
            this.position++;
            return result;
        }

        while (this.position < this.text.length && this.text[this.position] !== ']') {
            const value = this.parseValue();
            result.push(value);

            this.skipWhitespace();

            if (this.position < this.text.length && this.text[this.position] === ',') {
                this.position++; // Skip ','
                this.skipWhitespace();
            } else if (this.position < this.text.length && this.text[this.position] === ']') {
                break;
            } else {
                // If we don't have a comma or closing bracket, skip whitespace and continue
                // This handles newline-separated items without commas
                this.skipWhitespace();
                if (this.position < this.text.length && this.text[this.position] === ']') {
                    break;
                }
            }
        }

        if (this.position >= this.text.length || this.text[this.position] !== ']') {
            throw new Error(`Expected ']' at end of array at position ${this.position}`);
        }

        this.position++; // Skip ']'

        // Add type information if this was a typed array
        if (arrayType) {
            result._nbtArrayType = arrayType;
        }

        return result;
    }

    /**
     * Parse key (can be quoted or unquoted)
     */
    parseKey() {
        this.skipWhitespace();

        if (this.position >= this.text.length) {
            throw new Error('Unexpected end of input while parsing key');
        }

        if (this.text[this.position] === '"' || this.text[this.position] === "'") {
            return this.parseQuotedString();
        } else {
            return this.parseUnquotedString();
        }
    }

    /**
     * Parse quoted string "value"
     */
    parseQuotedString() {
        const quoteChar = this.text[this.position];
        if (quoteChar !== '"' && quoteChar !== "'") {
            throw new Error(`Expected quote at position ${this.position}`);
        }

        this.position++; // Skip opening quote
        const start = this.position;

        while (this.position < this.text.length && this.text[this.position] !== quoteChar) {
            if (this.text[this.position] === '\\') {
                this.position += 2; // Skip escaped character
            } else {
                this.position++;
            }
        }

        if (this.position >= this.text.length) {
            throw new Error('Unterminated quoted string');
        }

        const result = this.text.substring(start, this.position);
        this.position++; // Skip closing quote

        // Process escape sequences
        if (quoteChar === '"') {
            return result.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
        } else {
            return result.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
        }
    }

    /**
     * Parse unquoted string/identifier
     */
    parseUnquotedString() {
        const start = this.position;

        while (this.position < this.text.length) {
            const char = this.text[this.position];
            // Allow colons in unquoted strings for things like "minecraft:stone"
            // Only break on structural characters and whitespace
            if (char === ' ' || char === '\t' || char === '\n' || char === '\r' ||
                char === ',' || char === '{' || char === '}' ||
                char === '[' || char === ']') {
                break;
            }
            // Special case: break on colon only if we're parsing a key (not a value)
            if (char === ':' && this.isParsingKey) {
                break;
            }
            this.position++;
        }

        if (this.position === start) {
            throw new Error(`Empty identifier at position ${this.position}`);
        }

        return this.text.substring(start, this.position);
    }

    /**
     * Parse number (int or float with optional type suffixes)
     */
    parseNumber() {
        const start = this.position;

        // Handle negative sign
        if (this.text[this.position] === '-') {
            this.position++;
        }

        // Parse integer part
        let hasDigits = false;
        while (this.position < this.text.length &&
               this.text[this.position] >= '0' &&
               this.text[this.position] <= '9') {
            this.position++;
            hasDigits = true;
        }

        if (!hasDigits) {
            throw new Error(`Invalid number at position ${start}`);
        }

        // Check for decimal point
        let isFloat = false;
        if (this.position < this.text.length && this.text[this.position] === '.') {
            isFloat = true;
            this.position++;

            // Parse decimal part
            let hasDecimalDigits = false;
            while (this.position < this.text.length &&
                   this.text[this.position] >= '0' &&
                   this.text[this.position] <= '9') {
                this.position++;
                hasDecimalDigits = true;
            }

            if (!hasDecimalDigits) {
                throw new Error(`Invalid decimal number at position ${start}`);
            }
        }

        // Check for scientific notation (e.g., 1e-15, 2E+10)
        if (this.position < this.text.length &&
            (this.text[this.position].toLowerCase() === 'e')) {
            isFloat = true;
            this.position++; // Skip 'e' or 'E'

            // Check for +/- after E
            if (this.position < this.text.length &&
                (this.text[this.position] === '+' || this.text[this.position] === '-')) {
                this.position++;
            }

            // Parse exponent digits
            let hasExponentDigits = false;
            while (this.position < this.text.length &&
                   this.text[this.position] >= '0' &&
                   this.text[this.position] <= '9') {
                this.position++;
                hasExponentDigits = true;
            }

            if (!hasExponentDigits) {
                throw new Error(`Invalid scientific notation at position ${start}`);
            }
        }

        // Check for type suffixes (d, b, l, f, s, etc.)
        if (this.position < this.text.length) {
            const suffix = this.text[this.position].toLowerCase();
            if (suffix === 'd' || suffix === 'b' || suffix === 'l' || suffix === 'f' || suffix === 's') {
                this.position++;
                if (suffix === 'd' || suffix === 'f') {
                    isFloat = true;
                }
            }
        }

        let numberStr = this.text.substring(start, this.position);
        // Remove type suffixes for parsing
        numberStr = numberStr.replace(/[dblfs]$/i, '');

        if (isFloat) {
            const result = parseFloat(numberStr);
            if (isNaN(result)) {
                throw new Error(`Invalid float number: ${numberStr}`);
            }
            return result;
        } else {
            const result = parseInt(numberStr, 10);
            if (isNaN(result)) {
                throw new Error(`Invalid integer number: ${numberStr}`);
            }
            return result;
        }
    }

    /**
     * Parse boolean (true/false)
     */
    parseBoolean() {
        const remaining = this.text.substring(this.position);

        if (remaining.toLowerCase().startsWith('true') &&
            (this.position + 4 >= this.text.length ||
             /[\s,}\]]/.test(this.text[this.position + 4]))) {
            this.position += 4;
            return true;
        } else if (remaining.toLowerCase().startsWith('false') &&
                   (this.position + 5 >= this.text.length ||
                    /[\s,}\]]/.test(this.text[this.position + 5]))) {
            this.position += 5;
            return false;
        } else {
            throw new Error(`Expected 'true' or 'false' at position ${this.position}`);
        }
    }

    /**
     * Skip whitespace and comments
     */
    skipWhitespace() {
        while (this.position < this.text.length) {
            const char = this.text[this.position];
            if (char === ' ' || char === '\t' || char === '\n' || char === '\r') {
                this.position++;
            } else {
                break;
            }
        }
    }

    /**
     * Convert JavaScript object back to SNBT format
     * @param {any} obj - Object to stringify
     * @param {number} indent - Current indentation level
     * @returns {string} SNBT formatted string
     */
    stringify(obj, indent = 0) {
        return this.stringifyValue(obj, indent);
    }

    stringifyValue(value, indent = 0) {
        const indentStr = '\t'.repeat(indent);
        const nextIndentStr = '\t'.repeat(indent + 1);

        if (value === null || value === undefined) {
            return '""';
        } else if (typeof value === 'boolean') {
            return value ? 'true' : 'false';
        } else if (typeof value === 'number') {
            if (Number.isInteger(value)) {
                return value.toString();
            } else {
                return value.toString() + 'd';
            }
        } else if (typeof value === 'string') {
            // Check if string needs quotes - allow colons for minecraft:item format
            if (/^[a-zA-Z_][a-zA-Z0-9_:]*$/.test(value) &&
                value !== 'true' && value !== 'false') {
                return value;
            } else {
                // Escape quotes and backslashes
                const escaped = value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
                return `"${escaped}"`;
            }
        } else if (Array.isArray(value)) {
            if (value.length === 0) {
                return '[]';
            }
            const items = value.map(item => nextIndentStr + this.stringifyValue(item, indent + 1));
            return '[\n' + items.join(',\n') + '\n' + indentStr + ']';
        } else if (typeof value === 'object') {
            const keys = Object.keys(value);
            if (keys.length === 0) {
                return '{}';
            }
            const items = keys.map(key => {
                const keyStr = /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key) ? key : `"${key}"`;
                return nextIndentStr + keyStr + ': ' + this.stringifyValue(value[key], indent + 1);
            });
            return '{\n' + items.join(',\n') + '\n' + indentStr + '}';
        } else {
            return '""';
        }
    }
}

module.exports = SNBTParser;