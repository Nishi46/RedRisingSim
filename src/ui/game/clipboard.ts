// Copying to the clipboard. navigator.clipboard is missing outside https and localhost, and it can be refused, so
// callers show the text to copy by hand when this returns false.

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
