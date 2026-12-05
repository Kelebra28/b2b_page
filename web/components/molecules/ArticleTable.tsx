import type { ReactNode } from "react";
import styles from "./ArticleTable.module.css";

type Props = { head: string[]; rows: ReactNode[][] };

/** Molecule: tabla dentro de un artículo (cualquier número de columnas; en móvil se desplaza de lado). Dumb. */
export function ArticleTable({ head, rows }: Props) {
  return (
    <div className={styles.wrap} tabIndex={0} role="region" aria-label={`Tabla: ${head.join(", ")}`}>
      <table className={styles.table}>
        <thead>
          <tr>{head.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
