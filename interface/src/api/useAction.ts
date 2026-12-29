import { useState } from "react";
import { raison } from "./client";

/** Une action à la fois, avec son message si elle échoue. Rend vrai si elle a réussi. */
export function useAction() {
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);

  const agir = async (action: () => Promise<unknown>) => {
    if (enCours) return false;
    setEnCours(true);
    setMessage("");
    try {
      await action();
      return true;
    } catch (e) {
      setMessage(raison(e));
      return false;
    } finally {
      setEnCours(false);
    }
  };

  return { message, setMessage, enCours, agir };
}
