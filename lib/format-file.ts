export const fileSize = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
export const fileExt = (name: string) => (name.split(".").pop() ?? "").toUpperCase();
