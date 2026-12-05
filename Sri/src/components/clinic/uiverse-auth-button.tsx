/*
 * From Uiverse.io by doniaskima - https://uiverse.io/doniaskima/wicked-eagle-30
 * MIT License, Copyright (c) doniaskima (doniaskima)
 */
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface UiverseAuthButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  /** "compact" fits single-line header toolbars; "default" matches the full Uiverse proportions */
  size?: "compact" | "default";
}

export function UiverseAuthButton({
  children,
  className,
  size = "default",
  type = "button",
  ...props
}: UiverseAuthButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "uiverse-wicked-eagle whitespace-nowrap shrink-0",
        size === "compact" && "uiverse-wicked-eagle--compact",
        className,
      )}
      {...props}
    >
      <span className="uiverse-wicked-eagle__text-container">
        <span className="uiverse-wicked-eagle__text">{children}</span>
      </span>
    </button>
  );
}
