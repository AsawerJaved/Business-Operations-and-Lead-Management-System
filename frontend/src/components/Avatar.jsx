import { initials } from "../utils/format";

export default function Avatar({ firstName, lastName, size = "md" }) {
  const sizes = { sm: "h-6 w-6 text-[10px]", md: "h-8 w-8 text-xs", lg: "h-11 w-11 text-sm" };
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-primary text-white font-medium ${sizes[size]}`}
    >
      {initials(firstName, lastName)}
    </div>
  );
}
