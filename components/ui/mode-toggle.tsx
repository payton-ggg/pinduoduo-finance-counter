"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const THEME_OPTIONS = [
  { id: "dark", label: "Dark", swatch: "#16181d", ring: "#69a1c9" },
  { id: "modern", label: "Modern", swatch: "#1d3549", ring: "#4985b6" },
  { id: "fresh-sky", label: "Fresh Sky", swatch: "#f4fbff", ring: "#f15d0e" },
  { id: "green", label: "Green", swatch: "#163b1e", ring: "#54c13e" },
] as const;

export function ThemeDots() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="flex items-center gap-2">
      {THEME_OPTIONS.map((opt) => {
        const isActive = mounted && theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setTheme(opt.id)}
            title={`Тема: ${opt.label}`}
            aria-label={`Тема: ${opt.label}`}
            className={`size-4 rounded-full transition-all cursor-pointer border ${
              isActive
                ? "scale-110 ring-2 ring-offset-2 ring-offset-[var(--bg-app)]"
                : "opacity-80 hover:opacity-100 hover:scale-105"
            }`}
            style={{
              backgroundColor: opt.swatch,
              borderColor: isActive ? opt.ring : "rgba(255,255,255,0.22)",
              boxShadow: isActive ? `0 0 0 2px ${opt.ring}` : undefined,
            }}
          />
        );
      })}
    </div>
  );
}

export function ModeToggle() {
  const { setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon">
          <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setTheme("dark")}>Dark</DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("modern")}>Modern Ink</DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("fresh-sky")}>Fresh Sky</DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("green")}>Green</DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("light")}>Light</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
