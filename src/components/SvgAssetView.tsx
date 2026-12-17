import { useMemo } from 'react';

interface SvgAssetViewProps {
  svgContent: string;
  alt: string;
  className?: string;
}

export function SvgAssetView({ svgContent, alt, className = '' }: SvgAssetViewProps) {
  const dataUri = useMemo(() => {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgContent)}`;
  }, [svgContent]);

  return (
    <img
      src={dataUri}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={false}
      className={`select-none object-contain ${className}`}
    />
  );
}
