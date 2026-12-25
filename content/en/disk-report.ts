import type { ReportData } from "../dictionary";
import { disk, folders as pt, machine, slots } from "../disk-report.ts";

/** Nome e aviso de cada pasta que não é nome próprio do Windows. O resto fica como o sistema mostra. */
const names: Record<string, string> = {
  "Demais pastas": "Other folders",
  "Demais arquivos": "Other files",
  "Arquivos na raiz": "Files in the root",
  "Instaladores antigos": "Old installers",
};
const notes: Record<string, string> = {
  Users: "Another 186.40 GB from OneDrive show up in the folder, but they are only in the cloud.",
  Windows: "WinSxS is cleaned with DISM, never by hand.",
  Temp: "Safe to clean.",
};
const rename = (name: string) => names[name] ?? name;

const [first, ...others] = pt.map((folder) => ({
  ...folder,
  name: rename(folder.name),
  children: folder.children.map((child) => ({ ...child, name: rename(child.name) })),
  ...(folder.note && { note: notes[folder.name] }),
}));

export const report: ReportData = {
  machine,
  disk,
  hardware: [
    {
      name: "512 GB NVMe SSD",
      status: "ok",
      verdict: "Healthy",
      readings: [
        { label: "Remaining life", value: "96%", share: 0.96 },
        { label: "Temperature", value: "41 °C", celsius: 41 },
        { label: "Media errors", value: "0" },
        { label: "Hours on", value: "5,212" },
      ],
      source: "Read from the disk controller (NVMe, log 02h)",
    },
    {
      name: "8 GB of RAM",
      status: "atencao",
      verdict: "Attention",
      readings: [
        { label: "In use", value: "89%", share: 0.89 },
        { label: "Slots", value: "1 of 2" },
        { label: "Rated", value: "3,200 MT/s" },
        { label: "Effective", value: "2,666 MT/s" },
      ],
      source: "Measured before the scan, so the machine is not blamed for the test",
    },
  ],
  slots,
  advice: [
    {
      severity: "High",
      status: "atencao",
      title: "Free space below the safe limit",
      text: "Drive C: with 12.9% free.",
      action: "Run the “Safe to clean” items in the report: 18.74 GB can be recovered.",
      rule: "HW-DISK-006",
    },
    {
      severity: "Medium",
      status: "atencao",
      title: "Physical memory under heavy load",
      text: "Usage at 89% (6.98 of 7.84 GB), with no headroom for load peaks.",
      action: "Check the manufacturer’s manual for how much the board takes. There is one free slot.",
      rule: "HW-MEM-007",
    },
    {
      severity: "Informational",
      status: "info",
      title: "Memory below its rated speed",
      text: "The module is rated at 3,200 MT/s and runs at 2,666. That is usually a platform limit, not a defect.",
      action: "Check the BIOS for an available memory profile.",
      rule: "HW-MEM-004",
    },
  ],
  folders: [first!, ...others],
  note: "Preview of the HTML report the tool generates, translated from Portuguese. The machine, the user, the folders and the values are fictional. The diagnostic rules are the ones in the public code.",
};
