import Lulu from "/mascots/LuluHome.png?url";
import Meep from "/mascots/Meep3.png?url";
import Poro from "/mascots/Poro4.png?url";

/** Decor des grandes fenetres. Places et halos : `mascots.css`. */
export default function MascotsLayer() {
  return (
    <div className="mascots-layer" aria-hidden>
      <div className="mascot poro-left">
        <img src={Poro} alt="" draggable={false} />
      </div>
      <div className="mascot poro-right">
        <img src={Poro} alt="" draggable={false} className="-scale-x-100" />
      </div>
      <div className="mascot meep">
        <img src={Meep} alt="" draggable={false} />
      </div>
      <div className="mascot lulu">
        <img src={Lulu} alt="" draggable={false} />
      </div>
    </div>
  );
}
