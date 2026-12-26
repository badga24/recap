import type { ReactNode } from "react";
import { Carte } from "@/bibliotheque/Carte";

/** Dans une liste, un événement ou un récap à ouvrir. « vers » : son adresse, « recaps/3 ». */
export const CarteLien = ({ vers, titre, detail, children }: { vers: string; titre: string; detail: string; children?: ReactNode }) => (
  <li>
    <Carte en="a" href={`#/${vers}`} className="block hover:border-primary">
      <span data-voyage={vers} className="block w-fit font-medium wrap-anywhere">{titre}</span>
      <span className="block text-sm text-on-surface-variant wrap-anywhere">{detail}</span>
      {children}
    </Carte>
  </li>
);
