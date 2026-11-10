// MIT · BuildWithMe-UI contributors. Original implementation.
'use client';
import { useAnimation, type AnimationProps } from './buildwithme-border-trace-button-utils/use-animation';
import './buildwithme-border-trace-button-utils/base.css';
import './buildwithme-border-trace-button-utils/border-trace-button.css';

export default function BorderTraceButton({
  paused = false,
  label = 'Explore the possibilities',
  onClick,
  className,
  icon,
}: AnimationProps & {
  label?: string;
  onClick?: () => void;
  className?: string;
  icon?: React.ReactNode;
}) {
  const { ref, active } = useAnimation(paused);
  return (
    <div ref={ref} className={`bw-demo ${className || ''}`} data-active={active}>
      <button type="button" className="bw-button bw-trace" onClick={onClick}>
        <span>
          {icon}
          {label}
        </span>
      </button>
    </div>
  );
}
