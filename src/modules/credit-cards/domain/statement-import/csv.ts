const QUOTE = '"';

const splitRecord = (line: string): string[] => {
  const fields: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];

    if (quoted && char === QUOTE && line[index + 1] === QUOTE) {
      field += QUOTE;
      index += 1;
    } else if (char === QUOTE) {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      fields.push(field);
      field = '';
    } else {
      field += char;
    }
  }

  fields.push(field);

  return fields;
};

export const parseCsv = (text: string): string[][] =>
  text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .map(splitRecord);
