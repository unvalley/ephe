/** Joins class names, skipping the falsy ones. */
export const cx = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(" ");
