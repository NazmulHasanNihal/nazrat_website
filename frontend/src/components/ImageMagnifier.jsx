import React, { useState } from 'react';
import ProgressiveImage from './ProgressiveImage';

export default function ImageMagnifier({ 
  src, 
  alt, 
  width, 
  height, 
  className = '', 
  magnifierHeight = 250, 
  magnifierWidth = 250, 
  zoomLevel = 2 
}) {
  const [showMagnifier, setShowMagnifier] = useState(false);
  const [[x, y], setXY] = useState([0, 0]);

  return (
    <div 
      className={`relative inline-block w-full h-full overflow-hidden ${className}`}
      onMouseEnter={(e) => {
        setShowMagnifier(true);
      }}
      onMouseLeave={() => {
        setShowMagnifier(false);
      }}
      onMouseMove={(e) => {
        const elem = e.currentTarget;
        const { top, left, width, height } = elem.getBoundingClientRect();

        let mouseX = e.pageX - left - window.scrollX;
        let mouseY = e.pageY - top - window.scrollY;

        // Prevent magnifier from going outside the image bounds
        mouseX = Math.max(0, Math.min(mouseX, width));
        mouseY = Math.max(0, Math.min(mouseY, height));
        
        setXY([mouseX, mouseY]);
      }}
    >
      <ProgressiveImage
        src={src}
        alt={alt}
        width={width}
        height={height}
        className="w-full h-full object-cover transition-transform duration-1000 ease-out"
      />

      <div
        className="absolute pointer-events-none rounded-full border border-gray-200 shadow-xl bg-white bg-no-repeat transition-opacity duration-200"
        style={{
          display: showMagnifier ? 'block' : 'none',
          top: `${y - magnifierHeight / 2}px`,
          left: `${x - magnifierWidth / 2}px`,
          width: `${magnifierWidth}px`,
          height: `${magnifierHeight}px`,
          backgroundImage: `url('${src}')`,
          backgroundSize: `${width * zoomLevel}px ${height * zoomLevel}px`,
          // Calculate the background position so the hovered area is centered
          backgroundPositionX: `${-x * zoomLevel + magnifierWidth / 2}px`,
          backgroundPositionY: `${-y * zoomLevel + magnifierHeight / 2}px`,
          zIndex: 50
        }}
      ></div>
    </div>
  );
}
