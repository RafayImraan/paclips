type SkeletonProps = {
  className?: string;
  as?: "span" | "div";
  children?: React.ReactNode;
};

export function Skeleton({ className = "", as: Tag = "span", children }: SkeletonProps) {
  return <Tag className={className} aria-hidden="true">{children}</Tag>;
}
