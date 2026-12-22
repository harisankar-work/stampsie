import { importFiles } from '../state/actions';

/** Opens the photo picker. */
export function pickFiles() { document.querySelector<HTMLInputElement>('#picker')?.click(); }
export const imagesIn = (t: DataTransfer | null) => [...(t?.files ?? [])];
export { importFiles };
