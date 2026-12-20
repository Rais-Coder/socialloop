import { Link } from "react-router-dom";
import { AutoAwesomeRounded } from "@mui/icons-material";
export function Brand() {
  return (
    <Link className="brand" to="/">
      <span className="brand-icon">
        <AutoAwesomeRounded />
      </span>{" "}
      Social<span>Loop</span>
    </Link>
  );
}
