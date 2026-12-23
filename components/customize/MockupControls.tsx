"use client";

type MockupControlsProps = {
  zoom: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  onZoomChange: (value: number) => void;
  onOffsetXChange: (value: number) => void;
  onOffsetYChange: (value: number) => void;
  onRotationChange: (value: number) => void;
};

export function MockupControls({
  zoom,
  offsetX,
  offsetY,
  rotation,
  onZoomChange,
  onOffsetXChange,
  onOffsetYChange,
  onRotationChange,
}: MockupControlsProps) {
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-2">
      <Slider
        id="zoom"
        label="Zoom"
        value={zoom}
        min={50}
        max={200}
        suffix="%"
        onChange={onZoomChange}
      />
      <Slider
        id="offset-x"
        label="Horizontal"
        value={offsetX}
        min={-100}
        max={100}
        suffix="%"
        onChange={onOffsetXChange}
      />
      <Slider
        id="offset-y"
        label="Vertical"
        value={offsetY}
        min={-100}
        max={100}
        suffix="%"
        onChange={onOffsetYChange}
      />
      <Slider
        id="rotation"
        label="Rotation"
        value={rotation}
        min={-15}
        max={15}
        suffix="°"
        onChange={onRotationChange}
      />

    </div>
  );
}

function Slider({
  id,
  label,
  value,
  min,
  max,
  suffix,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  suffix: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-1">
        <label htmlFor={id} className="text-sm font-semibold theme-text">
          {label}
        </label>
        <span className="text-sm font-bold theme-accent">
          {value}
          {suffix}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-9 w-full accent-[#00A8C0]"
      />
    </div>
  );
}
