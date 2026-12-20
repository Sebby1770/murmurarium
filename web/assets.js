// The single-file build supplies the same interface with embedded resources.
export const asset = filename => new URL(filename,import.meta.url);
