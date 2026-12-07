import type { ButtonHTMLAttributes } from "react";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ style, ...props }: ButtonProps) {
  return (
    <button
      style={{ padding: "0.5rem 1rem", cursor: "pointer", ...style }}
      {...props}
    />
  );
}
