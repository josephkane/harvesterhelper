// Lint self-test fixture: every line below must be rejected (ST-4).
export const now = () => new Date();
export const stamp = () => Date.now();
export const roll = () => Math.random();
export const today = () => Temporal.Now.plainDateISO();
export const env = () => process.env;
export const later = () => setTimeout(() => {}, 1);
