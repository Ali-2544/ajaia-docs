/**
 * A stable colour per person, so the same user looks the same everywhere.
 * Indexed by the first letter, which puts Alice on blue, Bob on green and
 * Carol on purple, and gives everyone else a sensible colour.
 */

export type AvatarStyle = {
  /** Solid avatar circle. */
  avatar: string;
  /** Soft chip used for owner/"Shared" badges. */
  chip: string;
};

const PALETTE: AvatarStyle[] = [
  { avatar: "bg-blue-600", chip: "bg-blue-50 text-blue-700" },
  { avatar: "bg-emerald-600", chip: "bg-emerald-50 text-emerald-700" },
  { avatar: "bg-purple-600", chip: "bg-purple-50 text-purple-700" },
  { avatar: "bg-amber-600", chip: "bg-amber-50 text-amber-700" },
  { avatar: "bg-pink-600", chip: "bg-pink-50 text-pink-700" },
  { avatar: "bg-teal-600", chip: "bg-teal-50 text-teal-700" },
];

export function avatarStyle(name: string): AvatarStyle {
  const letter = name.trim().toUpperCase().charCodeAt(0);
  if (Number.isNaN(letter)) return PALETTE[0];

  const index = ((letter - 65) % PALETTE.length + PALETTE.length) % PALETTE.length;
  return PALETTE[index];
}

export function initial(name: string): string {
  return name.trim().slice(0, 1).toUpperCase() || "?";
}
