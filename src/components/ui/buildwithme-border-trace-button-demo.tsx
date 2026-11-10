import { useState } from "react";
import Component from "@/components/ui/buildwithme-border-trace-button";

export default function Demo() {
  const [clicked, setClicked] = useState(false);
  return (
    <div data-bwm-theme="dark" className="flex min-h-screen w-full items-center justify-center bg-[#050505] px-6">
      <div className="w-full max-w-[760px]">
        <Component onClick={() => setClicked(true)} />
        <p role="status" className="mt-4 text-center text-sm text-white">{clicked ? "Action triggered locally" : ""}</p>
      </div>
    </div>
  );
}
