import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';

interface ProgressiveImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'onDrag' | 'onAnimationStart' | 'onDragStart' | 'onDragEnd' | 'ref'> {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  objectFit?: 'cover' | 'contain' | 'fill';
}

export default function ProgressiveImage({
  src,
  alt,
  className,
  containerClassName,
  objectFit = 'cover',
  ...props
}: ProgressiveImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [placeholderUrl, setPlaceholderUrl] = useState(src);

  useEffect(() => {
    // Generate an ultra-low quality blurry placeholder URL based on the provider
    if (src.includes('res.cloudinary.com')) {
      // Cloudinary: add blur effect and lowest quality
      // Usually format is /upload/v1234/
      // We can safely inject transformations after /upload/
      if (src.includes('/upload/')) {
        setPlaceholderUrl(src.replace('/upload/', '/upload/e_blur:1000,q_1,w_100/'));
      }
    } else if (src.includes('unsplash.com')) {
      // Unsplash: append blur and low width
      setPlaceholderUrl(`${src}&blur=100&w=100`);
    } else {
      // Fallback
      setPlaceholderUrl(src);
    }
  }, [src]);

  return (
    <div className={clsx("relative overflow-hidden bg-gray-100", containerClassName)}>
      {/* Blurred Low-Res Placeholder */}
      <img
        src={placeholderUrl}
        alt={alt}
        className={clsx(
          "absolute inset-0 w-full h-full transform scale-110 blur-xl z-0",
          objectFit === 'cover' ? 'object-cover' : 'object-contain'
        )}
        aria-hidden="true"
      />

      {/* High-Res Image (fades in smoothly when loaded) */}
      <motion.img
        src={src}
        alt={alt}
        className={clsx(
          "relative z-10 w-full h-full",
          objectFit === 'cover' ? 'object-cover' : 'object-contain',
          className
        )}
        initial={{ opacity: 0 }}
        animate={{ opacity: isLoaded ? 1 : 0 }}
        transition={{ duration: 0.6, ease: "easeInOut" }}
        onLoad={() => setIsLoaded(true)}
        {...props}
      />
    </div>
  );
}
