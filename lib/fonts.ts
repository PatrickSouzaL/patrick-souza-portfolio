import { Geist, JetBrains_Mono } from "next/font/google";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap", preload: false });

/** Classe do `<html>`: as duas famílias, como variáveis do CSS. */
export const fonts = `${geist.variable} ${jetbrains.variable}`;
