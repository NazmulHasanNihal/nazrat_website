import React, { useState, useEffect } from 'react';
import clsx from 'clsx';

interface ProgressiveImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'onDrag' | 'onAnimationStart' | 'onDragStart' | 'onDragEnd' | 'ref'> {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  objectFit?: 'cover' | 'contain' | 'fill';
  width?: number | string;
  height?: number | string;
}

export default function ProgressiveImage({
  src,
  alt,
  className,
  containerClassName,
  objectFit = 'cover',
  width,
  height,
  ...props
}: ProgressiveImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [placeholderUrl, setPlaceholderUrl] = useState(src);

  useEffect(() => {
    // Generate an ultra-low quality blurry placeholder URL based on the provider
    if (src.includes('res.cloudinary.com')) {
      if (src.includes('/upload/')) {
        setPlaceholderUrl(src.replace('/upload/', '/upload/e_blur:1000,q_1,w_100/'));
      }
    } else if (src.includes('unsplash.com')) {
      setPlaceholderUrl(`${src}&blur=100&w=100`);
    } else {
      setPlaceholderUrl(src);
    }
  }, [src]);

  // Intrinsic dimensions eliminate CLS (cumulative layout shift) on slow loads.
  const dims = width && height
    ? { width, height, style: { aspectRatio: `${width} / ${height}` } }
    : {};

  return (
    <div className={clsx("relative overflow-hidden bg-gray-100", containerClassName)} {...dims}>
      {/* Blurred Low-Res Placeholder */}
      <img
        src={placeholderUrl}
        alt={alt}
        className={clsx(
          "absolute inset-0 w-full h-full transform scale-110 blur-xl z-0",
          objectFit === 'cover' ? 'object-cover' : 'object-contain'
        )}
        aria-hidden="true"
        loading="lazy"
        decoding="async"
      />

      {/* High-Res Image (fades in via CSS when loaded) */}
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        className={clsx(
          "relative z-10 w-full h-full transition-opacity duration-500 ease-in-out",
          objectFit === 'cover' ? 'object-cover' : 'object-contain',
          isLoaded ? 'opacity-100' : 'opacity-0',
          className
        )}
        onLoad={() => setIsLoaded(true)}
        {...props}
      />
    </div>
  );
}
