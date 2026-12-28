import { Link } from "react-router";
import { caderno, pendente } from "../dados/caderno.ts";
export function RevisaoCaderno() {
  const total = Object.values(caderno.usar()).filter(pendente).length;
  return total ? (
    <Link className="registro" to="/caderno?f=Para+revisar">
      Revisar no caderno ({total})
    </Link>
  ) : null;
}
