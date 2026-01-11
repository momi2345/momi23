
import React from 'react';

interface Props {
  className?: string;
}

const Skeleton: React.FC<Props> = ({ className }) => {
  return (
    <div className={`bg-zinc-900/50 animate-pulse rounded-xl ${className}`} />
  );
};

export default Skeleton;
