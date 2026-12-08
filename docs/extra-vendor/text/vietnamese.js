// vietnamese-conversion 2.0.0, MIT. Original: https://github.com/duydev/vietnamese-conversion
const modules = {
"./VietnameseConversion": function(module,exports,require){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.VietnameseConversion = void 0;
var charsets_1 = __importDefault(require("./charsets"));
/**
 * Class for converting Vietnamese text between different character sets
 * Implements the VietnameseConversionInterface
 */
var VietnameseConversion = /** @class */ (function () {
    /**
     * Creates a new VietnameseConversion instance
     * @param text - The Vietnamese text to be converted
     * @param charset - The character set of the input text
     * @throws Error if the charset is not valid
     */
    function VietnameseConversion(text, charset) {
        this._charsets = charsets_1.default;
        this._regexCache = new Map();
        if (text === null || text === undefined) {
            this._text = '';
        }
        else {
            this._text = text;
        }
        if (!this.isValidCharset(charset)) {
            throw Error('Charset is not valid');
        }
        this._charset = charset.toUpperCase();
    }
    /**
     * Checks if the provided charset is valid
     * @param charset - The charset to validate
     * @returns True if the charset is valid, false otherwise
     */
    VietnameseConversion.prototype.isValidCharset = function (charset) {
        if (!charset)
            return false;
        var charsetNames = Object.keys(this._charsets);
        return charsetNames.indexOf(charset.toUpperCase()) > -1;
    };
    /**
     * Gets the character array for a specific charset
     * @param charset - The charset to get characters for
     * @returns Array of characters for the specified charset
     */
    VietnameseConversion.prototype.getCharsArray = function (charset) {
        return this._charsets[charset];
    };
    /**
     * Gets a cached RegExp object for a character
     * @param char - The character to create a RegExp for
     * @returns A RegExp object for the character
     */
    VietnameseConversion.prototype.getRegExp = function (char) {
        if (this._regexCache.has(char)) {
            return this._regexCache.get(char);
        }
        var escapedChar = this.escapeRegExp(char);
        var re = new RegExp(escapedChar, 'g');
        this._regexCache.set(char, re);
        return re;
    };
    /**
     * Gets a cached RegExp object for a placeholder
     * @param index - The index of the placeholder
     * @returns A RegExp object for the placeholder
     */
    VietnameseConversion.prototype.getPlaceholderRegExp = function (index) {
        var placeholder = "::".concat(index, "::");
        if (this._regexCache.has(placeholder)) {
            return this._regexCache.get(placeholder);
        }
        var re = new RegExp(placeholder, 'g');
        this._regexCache.set(placeholder, re);
        return re;
    };
    /**
     * Escapes special characters in a string for use in a RegExp
     * @param string - The string to escape
     * @returns The escaped string
     */
    VietnameseConversion.prototype.escapeRegExp = function (string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    };
    /**
     * Gets the current charset of the text
     * @returns The current charset name
     */
    VietnameseConversion.prototype.getCharset = function () {
        return this._charset.toLowerCase();
    };
    /**
     * Gets the current text
     * @returns The current text
     */
    VietnameseConversion.prototype.getText = function () {
        return this._text;
    };
    /**
     * Creates a combined character with diacritics from base and tone patterns
     * @param basePattern - The base pattern (e.g., "a^")
     * @param tonePattern - The tone pattern (e.g., "a'")
     * @param viqrToUnicodeMap - Mapping from VIQR to Unicode characters
     * @returns The combined Unicode character or null if combination fails
     */
    VietnameseConversion.prototype.createDiacriticCombination = function (basePattern, tonePattern, viqrToUnicodeMap) {
        if (!basePattern || !tonePattern) {
            return null;
        }
        if (!viqrToUnicodeMap[basePattern] || !viqrToUnicodeMap[tonePattern]) {
            return null;
        }
        var baseChar = viqrToUnicodeMap[basePattern];
        var toneChar = viqrToUnicodeMap[tonePattern];
        try {
            var baseNormalized = baseChar.normalize('NFD');
            var toneNormalized = toneChar.normalize('NFD').slice(-1);
            return (baseNormalized + toneNormalized).normalize('NFC');
        }
        catch (e) {
            return null;
        }
    };
    /**
     * Special conversion method from VIQR to Unicode
     * Handles complex character combinations with diacritics
     * @param viqrText - The VIQR text to convert
     * @returns The converted Unicode text
     */
    VietnameseConversion.prototype.viqrToUnicodeSpecial = function (viqrText) {
        if (!viqrText)
            return '';
        var viqrChars = this.getCharsArray('VIQR');
        var unicodeChars = this.getCharsArray('UNICODE');
        var viqrToUnicodeMap = {};
        for (var i = 0; i < viqrChars.length; i++) {
            viqrToUnicodeMap[viqrChars[i]] = unicodeChars[i];
        }
        viqrToUnicodeMap['du+.'] = 'dụ';
        viqrToUnicodeMap["vi'"] = 'ví';
        viqrToUnicodeMap['mo^.t'] = 'một';
        var vowels = ['a', 'e', 'i', 'o', 'u', 'y'];
        var toneMarks = ["'", '`', '?', '~', '.'];
        var diacritics = ['^', '+', '('];
        for (var _i = 0, vowels_1 = vowels; _i < vowels_1.length; _i++) {
            var vowel = vowels_1[_i];
            for (var _a = 0, diacritics_1 = diacritics; _a < diacritics_1.length; _a++) {
                var diacritic = diacritics_1[_a];
                for (var _b = 0, toneMarks_1 = toneMarks; _b < toneMarks_1.length; _b++) {
                    var tone = toneMarks_1[_b];
                    var pattern = "".concat(vowel).concat(diacritic).concat(tone);
                    var basePattern = "".concat(vowel).concat(diacritic);
                    var tonePattern = "".concat(vowel).concat(tone);
                    var combinedChar = this.createDiacriticCombination(basePattern, tonePattern, viqrToUnicodeMap);
                    if (combinedChar) {
                        viqrToUnicodeMap[pattern] = combinedChar;
                    }
                }
            }
        }
        var patterns = Object.keys(viqrToUnicodeMap).sort(function (a, b) { return b.length - a.length; });
        var result = viqrText;
        for (var _c = 0, patterns_1 = patterns; _c < patterns_1.length; _c++) {
            var pattern = patterns_1[_c];
            var regex = new RegExp(this.escapeRegExp(pattern), 'g');
            result = result.replace(regex, viqrToUnicodeMap[pattern]);
        }
        return result;
    };
    /**
     * Converts text to the specified character set
     * @param charset - The target character set
     * @returns The converted text in the target charset
     * @throws Error if the charset is not valid
     */
    VietnameseConversion.prototype.toCharset = function (charset) {
        if (!this.isValidCharset(charset)) {
            throw Error('Charset is not valid');
        }
        var upperCharset = charset.toUpperCase();
        if (this._charset === upperCharset) {
            return this._text;
        }
        if (!this._text) {
            return '';
        }
        if (this._charset === 'VIQR' && upperCharset === 'UNICODE') {
            return this.viqrToUnicodeSpecial(this._text);
        }
        var fromCharsArray = this.getCharsArray(this._charset);
        var toCharsArray = this.getCharsArray(upperCharset);
        var countChars = fromCharsArray.length;
        var text = this._text;
        for (var i = 0; i < countChars; i++) {
            var char = fromCharsArray[i];
            text = text.replace(this.getRegExp(char), "::".concat(i, "::"));
        }
        for (var i = 0; i < countChars; i++) {
            var char = toCharsArray[i];
            text = text.replace(this.getPlaceholderRegExp(i), char);
        }
        return text;
    };
    return VietnameseConversion;
}());
exports.VietnameseConversion = VietnameseConversion;
exports.default = VietnameseConversion;
},
"./types": function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CharsetName = void 0;
var CharsetName;
(function (CharsetName) {
    CharsetName["UNICODE"] = "UNICODE";
    CharsetName["VNI"] = "VNI";
    CharsetName["TCVN3"] = "TCVN3";
    CharsetName["VIQR"] = "VIQR";
})(CharsetName || (exports.CharsetName = CharsetName = {}));
},
"./index": function(module,exports,require){
"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CharsetName = exports.VietnameseConversion = void 0;
var VietnameseConversion_1 = require("./VietnameseConversion");
Object.defineProperty(exports, "VietnameseConversion", { enumerable: true, get: function () { return VietnameseConversion_1.VietnameseConversion; } });
var types_1 = require("./types");
Object.defineProperty(exports, "CharsetName", { enumerable: true, get: function () { return types_1.CharsetName; } });
__exportStar(require("./functions"), exports);
},
"./functions": function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.detectCharset = exports.createConverter = exports.toVIQR = exports.toTCVN3 = exports.toVNI = exports.toUnicode = void 0;
var VietnameseConversion_1 = require("./VietnameseConversion");
var conversionCache = new Map();
/**
 * Creates a cache key from the text and charset information
 * @param text - The text to convert
 * @param fromCharset - Source character set
 * @param toCharset - Target character set
 * @returns A unique string key for caching
 */
function getCacheKey(text, fromCharset, toCharset) {
    return "".concat(fromCharset, ":").concat(toCharset, ":").concat(text);
}
/**
 * Converts text from one Vietnamese character set to another
 * @param text - The text to convert
 * @param fromCharset - Source character set
 * @param toCharset - Target character set
 * @returns The converted text
 */
function convert(text, fromCharset, toCharset) {
    if (!text)
        return '';
    var cacheKey = getCacheKey(text, fromCharset, toCharset);
    if (conversionCache.has(cacheKey)) {
        return conversionCache.get(cacheKey);
    }
    var conversion = new VietnameseConversion_1.VietnameseConversion(text, fromCharset);
    var result = conversion.toCharset(toCharset);
    if (conversionCache.size > 1000) {
        var firstKey = conversionCache.keys().next().value;
        if (firstKey) {
            conversionCache.delete(firstKey);
        }
    }
    conversionCache.set(cacheKey, result);
    return result;
}
/**
 * Converts text from specified character set to Unicode
 * @param text - The text to convert
 * @param currentCharset - Current character set of the text
 * @returns The text converted to Unicode
 */
function toUnicode(text, currentCharset) {
    return convert(text, currentCharset, 'unicode');
}
exports.toUnicode = toUnicode;
/**
 * Converts text from specified character set to VNI
 * @param text - The text to convert
 * @param currentCharset - Current character set of the text
 * @returns The text converted to VNI format
 */
function toVNI(text, currentCharset) {
    return convert(text, currentCharset, 'vni');
}
exports.toVNI = toVNI;
/**
 * Converts text from specified character set to TCVN3
 * @param text - The text to convert
 * @param currentCharset - Current character set of the text
 * @returns The text converted to TCVN3 format
 */
function toTCVN3(text, currentCharset) {
    return convert(text, currentCharset, 'tcvn3');
}
exports.toTCVN3 = toTCVN3;
/**
 * Converts text from specified character set to VIQR
 * @param text - The text to convert
 * @param currentCharset - Current character set of the text
 * @returns The text converted to VIQR format
 */
function toVIQR(text, currentCharset) {
    return convert(text, currentCharset, 'viqr');
}
exports.toVIQR = toVIQR;
/**
 * Creates a custom converter function for a specific target charset
 * @param targetCharset - The target character set to convert to
 * @returns A conversion function that accepts text and source charset
 */
function createConverter(targetCharset) {
    return function (text, currentCharset) {
        return convert(text, currentCharset, targetCharset);
    };
}
exports.createConverter = createConverter;
/**
 * Detects the character set of the provided Vietnamese text
 * @param text - The text to analyze
 * @returns The detected character set or null if not determined
 */
function detectCharset(text) {
    if (!text)
        return null;
    var hasVNI = /[a-zA-Z][0-9]/.test(text);
    var hasVIQR = /[\^+\(\)\\\'`\?~\.]/.test(text);
    var hasUnicode = /[áàảãạăắằẳẵặâấầẩẫậéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵđĐ]/.test(text.toLowerCase());
    var hasTCVN3 = /[µ¸©·¡§ÌÐÝÓ¨®Ü¬­¹¶Ê»¼½Æ]/.test(text) && !hasUnicode && !hasVIQR && !hasVNI;
    if (hasUnicode)
        return 'unicode';
    if (hasVIQR && !hasVNI)
        return 'viqr';
    if (hasVNI && !hasVIQR)
        return 'vni';
    if (hasTCVN3)
        return 'tcvn3';
    return null;
}
exports.detectCharset = detectCharset;
},
"./charsets": function(module,exports,require){
"use strict";
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
var types_1 = require("./types");
var createCharset = function () {
    var charMappings = [
        { unicode: 'À', vni: 'AØ', tcvn3: 'Aµ', viqr: 'A`' },
        { unicode: 'Á', vni: 'AÙ', tcvn3: 'A¸', viqr: "A'" },
        { unicode: 'Â', vni: 'AÂ', tcvn3: '¢', viqr: 'A^' },
        { unicode: 'Ã', vni: 'AÕ', tcvn3: 'A·', viqr: 'A~' },
        { unicode: 'È', vni: 'EØ', tcvn3: 'EÌ', viqr: 'E`' },
        { unicode: 'É', vni: 'EÙ', tcvn3: 'EÐ', viqr: "E'" },
        { unicode: 'Ê', vni: 'EÂ', tcvn3: '£', viqr: 'E^' },
        { unicode: 'Ì', vni: 'Ì', tcvn3: 'I×', viqr: 'I`' },
        { unicode: 'Í', vni: 'Í', tcvn3: 'IÝ', viqr: "I'" },
        { unicode: 'Ò', vni: 'OØ', tcvn3: 'Oß', viqr: 'O`' },
        { unicode: 'Ó', vni: 'OÙ', tcvn3: 'Oã', viqr: "O'" },
        { unicode: 'Ô', vni: 'OÂ', tcvn3: '¤', viqr: 'O^' },
        { unicode: 'Õ', vni: 'OÕ', tcvn3: 'Oâ', viqr: 'O~' },
        { unicode: 'Ù', vni: 'UØ', tcvn3: 'Uï', viqr: 'U`' },
        { unicode: 'Ú', vni: 'UÙ', tcvn3: 'Uó', viqr: "U'" },
        { unicode: 'Ý', vni: 'YÙ', tcvn3: 'Yý', viqr: "Y'" },
        { unicode: 'à', vni: 'aø', tcvn3: 'µ', viqr: 'a`' },
        { unicode: 'á', vni: 'aù', tcvn3: '¸', viqr: "a'" },
        { unicode: 'â', vni: 'aâ', tcvn3: '©', viqr: 'a^' },
        { unicode: 'ã', vni: 'aõ', tcvn3: '·', viqr: 'a~' },
        { unicode: 'è', vni: 'eø', tcvn3: 'Ì', viqr: 'e`' },
        { unicode: 'é', vni: 'eù', tcvn3: 'Ð', viqr: "e'" },
        { unicode: 'ê', vni: 'eâ', tcvn3: 'ª', viqr: 'e^' },
        { unicode: 'ì', vni: 'ì', tcvn3: '×', viqr: 'i`' },
        { unicode: 'í', vni: 'í', tcvn3: 'Ý', viqr: "i'" },
        { unicode: 'ò', vni: 'oø', tcvn3: 'ß', viqr: 'o`' },
        { unicode: 'ó', vni: 'où', tcvn3: 'ã', viqr: "o'" },
        { unicode: 'ô', vni: 'oâ', tcvn3: '«', viqr: 'o^' },
        { unicode: 'õ', vni: 'oõ', tcvn3: 'â', viqr: 'o~' },
        { unicode: 'ù', vni: 'uø', tcvn3: 'ï', viqr: 'u`' },
        { unicode: 'ú', vni: 'uù', tcvn3: 'ó', viqr: "u'" },
        { unicode: 'ý', vni: 'yù', tcvn3: 'ý', viqr: "y'" },
        { unicode: 'Ă', vni: 'AÊ', tcvn3: '¡', viqr: 'A(' },
        { unicode: 'Đ', vni: 'Ñ', tcvn3: '§', viqr: 'DD' },
        { unicode: 'Ĩ', vni: 'Ó', tcvn3: 'IÜ', viqr: 'I~' },
        { unicode: 'Ũ', vni: 'UÕ', tcvn3: 'Uò', viqr: 'U~' },
        { unicode: 'Ơ', vni: 'Ô', tcvn3: '¥', viqr: 'O+' },
        { unicode: 'Ư', vni: 'Ö', tcvn3: '¦', viqr: 'U+' },
        { unicode: 'ă', vni: 'aê', tcvn3: '¨', viqr: 'a(' },
        { unicode: 'đ', vni: 'ñ', tcvn3: '®', viqr: 'dd' },
        { unicode: 'ĩ', vni: 'ó', tcvn3: 'Ü', viqr: 'i~' },
        { unicode: 'ũ', vni: 'uõ', tcvn3: 'ò', viqr: 'u~' },
        { unicode: 'ơ', vni: 'ô', tcvn3: '¬', viqr: 'o+' },
        { unicode: 'ư', vni: 'ö', tcvn3: '­', viqr: 'u+' },
        { unicode: 'Ạ', vni: 'AÏ', tcvn3: 'A¹', viqr: 'A.' },
        { unicode: 'Ả', vni: 'AÛ', tcvn3: 'A¶', viqr: 'A?' },
        { unicode: 'Ấ', vni: 'AÁ', tcvn3: '¢Ê', viqr: "A^'" },
        { unicode: 'Ầ', vni: 'AÀ', tcvn3: '¢Ç', viqr: 'A^`' },
        { unicode: 'Ẩ', vni: 'AÅ', tcvn3: '¢È', viqr: 'A^?' },
        { unicode: 'Ẫ', vni: 'AÃ', tcvn3: '¢É', viqr: 'A^~' },
        { unicode: 'Ậ', vni: 'AÄ', tcvn3: '¢Ë', viqr: 'A^.' },
        { unicode: 'Ắ', vni: 'AÉ', tcvn3: '¡¾', viqr: "A('" },
        { unicode: 'Ằ', vni: 'AÈ', tcvn3: '¡»', viqr: 'A(`' },
        { unicode: 'Ẳ', vni: 'AÚ', tcvn3: '¡¼', viqr: 'A(?' },
        { unicode: 'Ẵ', vni: 'AÜ', tcvn3: '¡½', viqr: 'A(~' },
        { unicode: 'Ặ', vni: 'AË', tcvn3: '¡Æ', viqr: 'A(.' },
        { unicode: 'Ẹ', vni: 'EÏ', tcvn3: 'EÑ', viqr: 'E.' },
        { unicode: 'Ẻ', vni: 'EÛ', tcvn3: 'EÎ', viqr: 'E?' },
        { unicode: 'Ẽ', vni: 'EÕ', tcvn3: 'EÏ', viqr: 'E~' },
        { unicode: 'Ế', vni: 'EÁ', tcvn3: '£Õ', viqr: "E^'" },
        { unicode: 'Ề', vni: 'EÀ', tcvn3: '£Ò', viqr: 'E^`' },
        { unicode: 'Ể', vni: 'EÅ', tcvn3: '£Ó', viqr: 'E^?' },
        { unicode: 'Ễ', vni: 'EÃ', tcvn3: '£Ô', viqr: 'E^~' },
        { unicode: 'Ệ', vni: 'EÄ', tcvn3: '£Ö', viqr: 'E^.' },
        { unicode: 'Ỉ', vni: 'Æ', tcvn3: 'IØ', viqr: 'I?' },
        { unicode: 'Ị', vni: 'Ò', tcvn3: 'IÞ', viqr: 'I.' },
        { unicode: 'Ọ', vni: 'OÏ', tcvn3: 'Oä', viqr: 'O.' },
        { unicode: 'Ỏ', vni: 'OÛ', tcvn3: 'Oá', viqr: 'O?' },
        { unicode: 'Ố', vni: 'OÁ', tcvn3: '¤è', viqr: "O^'" },
        { unicode: 'Ồ', vni: 'OÀ', tcvn3: '¤å', viqr: 'O^`' },
        { unicode: 'Ổ', vni: 'OÅ', tcvn3: '¤æ', viqr: 'O^?' },
        { unicode: 'Ỗ', vni: 'OÃ', tcvn3: '¤ç', viqr: 'O^~' },
        { unicode: 'Ộ', vni: 'OÄ', tcvn3: '¤é', viqr: 'O^.' },
        { unicode: 'Ớ', vni: 'ÔÙ', tcvn3: '¥í', viqr: "O+'" },
        { unicode: 'Ờ', vni: 'ÔØ', tcvn3: '¥ê', viqr: 'O+`' },
        { unicode: 'Ở', vni: 'ÔÛ', tcvn3: '¥ë', viqr: 'O+?' },
        { unicode: 'Ỡ', vni: 'ÔÕ', tcvn3: '¥ì', viqr: 'O+~' },
        { unicode: 'Ợ', vni: 'ÔÏ', tcvn3: '¥î', viqr: 'O+.' },
        { unicode: 'Ụ', vni: 'UÏ', tcvn3: 'Uô', viqr: 'U.' },
        { unicode: 'Ủ', vni: 'UÛ', tcvn3: 'Uñ', viqr: 'U?' },
        { unicode: 'Ứ', vni: 'ÖÙ', tcvn3: '¦ø', viqr: "U+'" },
        { unicode: 'Ừ', vni: 'ÖØ', tcvn3: '¦õ', viqr: 'U+`' },
        { unicode: 'Ử', vni: 'ÖÛ', tcvn3: '¦ö', viqr: 'U+?' },
        { unicode: 'Ữ', vni: 'ÖÕ', tcvn3: '¦÷', viqr: 'U+~' },
        { unicode: 'Ự', vni: 'ÖÏ', tcvn3: '¦ù', viqr: 'U+.' },
        { unicode: 'Ỳ', vni: 'YØ', tcvn3: 'Yú', viqr: 'Y`' },
        { unicode: 'Ỵ', vni: 'Î', tcvn3: 'Yþ', viqr: 'Y.' },
        { unicode: 'Ỷ', vni: 'Ë', tcvn3: 'Yû', viqr: 'Y?' },
        { unicode: 'Ỹ', vni: 'Ì', tcvn3: 'Yü', viqr: 'Y~' },
        { unicode: 'ạ', vni: 'aï', tcvn3: '¹', viqr: 'a.' },
        { unicode: 'ả', vni: 'aû', tcvn3: '¶', viqr: 'a?' },
        { unicode: 'ấ', vni: 'aá', tcvn3: 'Ê', viqr: "a^'" },
        { unicode: 'ầ', vni: 'aà', tcvn3: 'Ç', viqr: 'a^`' },
        { unicode: 'ẩ', vni: 'aå', tcvn3: 'È', viqr: 'a^?' },
        { unicode: 'ẫ', vni: 'aã', tcvn3: 'É', viqr: 'a^~' },
        { unicode: 'ậ', vni: 'aä', tcvn3: 'Ë', viqr: 'a^.' },
        { unicode: 'ắ', vni: 'aé', tcvn3: '¾', viqr: "a('" },
        { unicode: 'ằ', vni: 'aè', tcvn3: '»', viqr: 'a(`' },
        { unicode: 'ẳ', vni: 'aú', tcvn3: '¼', viqr: 'a(?' },
        { unicode: 'ẵ', vni: 'aü', tcvn3: '½', viqr: 'a(~' },
        { unicode: 'ặ', vni: 'aë', tcvn3: 'Æ', viqr: 'a(.' },
        { unicode: 'ẹ', vni: 'eï', tcvn3: 'Ñ', viqr: 'e.' },
        { unicode: 'ẻ', vni: 'eû', tcvn3: 'Î', viqr: 'e?' },
        { unicode: 'ẽ', vni: 'eõ', tcvn3: 'Ï', viqr: 'e~' },
        { unicode: 'ế', vni: 'eá', tcvn3: 'Õ', viqr: "e^'" },
        { unicode: 'ề', vni: 'eà', tcvn3: 'Ò', viqr: 'e^`' },
        { unicode: 'ể', vni: 'eå', tcvn3: 'Ó', viqr: 'e^?' },
        { unicode: 'ễ', vni: 'eã', tcvn3: 'Ô', viqr: 'e^~' },
        { unicode: 'ệ', vni: 'eä', tcvn3: 'Ö', viqr: 'e^.' },
        { unicode: 'ỉ', vni: 'æ', tcvn3: 'Ø', viqr: 'i?' },
        { unicode: 'ị', vni: 'ò', tcvn3: 'Þ', viqr: 'i.' },
        { unicode: 'ọ', vni: 'oï', tcvn3: 'ä', viqr: 'o.' },
        { unicode: 'ỏ', vni: 'oû', tcvn3: 'á', viqr: 'o?' },
        { unicode: 'ố', vni: 'oá', tcvn3: 'è', viqr: "o^'" },
        { unicode: 'ồ', vni: 'oà', tcvn3: 'å', viqr: 'o^`' },
        { unicode: 'ổ', vni: 'oå', tcvn3: 'æ', viqr: 'o^?' },
        { unicode: 'ỗ', vni: 'oã', tcvn3: 'ç', viqr: 'o^~' },
        { unicode: 'ộ', vni: 'oä', tcvn3: 'é', viqr: 'o^.' },
        { unicode: 'ớ', vni: 'ôù', tcvn3: 'í', viqr: "o+'" },
        { unicode: 'ờ', vni: 'ôø', tcvn3: 'ê', viqr: 'o+`' },
        { unicode: 'ở', vni: 'ôû', tcvn3: 'ë', viqr: 'o+?' },
        { unicode: 'ỡ', vni: 'ôõ', tcvn3: 'ì', viqr: 'o+~' },
        { unicode: 'ợ', vni: 'ôï', tcvn3: 'î', viqr: 'o+.' },
        { unicode: 'ụ', vni: 'uï', tcvn3: 'ô', viqr: 'u.' },
        { unicode: 'ủ', vni: 'uû', tcvn3: 'ñ', viqr: 'u?' },
        { unicode: 'ứ', vni: 'öù', tcvn3: 'ø', viqr: "u+'" },
        { unicode: 'ừ', vni: 'öø', tcvn3: 'õ', viqr: 'u+`' },
        { unicode: 'ử', vni: 'öû', tcvn3: 'ö', viqr: 'u+?' },
        { unicode: 'ữ', vni: 'öõ', tcvn3: '÷', viqr: 'u+~' },
        { unicode: 'ự', vni: 'öï', tcvn3: 'ù', viqr: 'u+.' },
        { unicode: 'ỳ', vni: 'yø', tcvn3: 'ú', viqr: 'y`' },
        { unicode: 'ỵ', vni: 'î', tcvn3: 'þ', viqr: 'y.' },
        { unicode: 'ỷ', vni: 'ë', tcvn3: 'û', viqr: 'y?' },
        { unicode: 'ỹ', vni: 'ì', tcvn3: 'ü', viqr: 'y~' },
    ];
    var result = {
        unicode: [],
        vni: [],
        tcvn3: [],
        viqr: [],
    };
    charMappings.forEach(function (mapping) {
        result.unicode.push(mapping.unicode);
        result.vni.push(mapping.vni);
        result.tcvn3.push(mapping.tcvn3);
        result.viqr.push(mapping.viqr);
    });
    return result;
};
var generatedCharsets = createCharset();
var UNICODE = generatedCharsets.unicode;
var VNI = generatedCharsets.vni;
var TCVN3 = generatedCharsets.tcvn3;
var VIQR = generatedCharsets.viqr;
var CHARSETS = (_a = {},
    _a[types_1.CharsetName.UNICODE] = UNICODE,
    _a[types_1.CharsetName.VNI] = VNI,
    _a[types_1.CharsetName.TCVN3] = TCVN3,
    _a[types_1.CharsetName.VIQR] = VIQR,
    _a);
exports.default = CHARSETS;
},
}; const cache={}; function require(id){ if(cache[id])return cache[id].exports; const module={exports:{}}; cache[id]=module; modules[id](module,module.exports,require); return module.exports;}
const lib=require("./index"); export const VietnameseConversion=lib.VietnameseConversion; export const toUnicode=lib.toUnicode;
export const CHARSETS=require("./charsets").default;
