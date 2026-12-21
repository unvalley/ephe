import { type ButtonProps, Button } from "@headlessui/react";
import { useUserActivity } from "../hooks/use-user-activity";

type FooterProps = {
  leftContent: React.ReactNode;
  centerContent?: React.ReactNode;
  rightContent: React.ReactNode;
  autoHide?: boolean;
};

export const Footer = ({ leftContent, rightContent, centerContent, autoHide = false }: FooterProps) => {
  const { isHidden } = useUserActivity({
    showDelay: 800,
  });

  const shouldHide = autoHide && isHidden;

  return (
    <footer
      // Keys pressed while moving through the footer's own controls are not typing, so focus keeps it shown
      className={`fixed inset-x-0 bottom-0 bg-transparent transition-opacity duration-300 ease-in-out focus-within:pointer-events-auto focus-within:opacity-100 ${
        shouldHide ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="mx-auto flex items-center justify-between px-2 py-1 text-sm">
        <div>{leftContent}</div>
        {centerContent ? (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">{centerContent}</div>
        ) : null}
        <div className="flex min-w-0 items-center gap-1">{rightContent}</div>
      </div>
    </footer>
  );
};

/** Every control in the footer row shares this box, so they line up on one 36px row. */
const footerSurfaceClassName =
  "inline-flex h-9 items-center rounded-md bg-white/90 text-[13px] whitespace-nowrap text-neutral-950 backdrop-blur-xl select-none dark:bg-neutral-950/85 dark:text-neutral-50";

/** Panels that open from the footer (the System menu, the date popover) float with the page showing through. */
export const footerPanelClassName = "rounded-xl bg-surface/95 shadow-floating backdrop-blur-xl";

export const footerButtonClassName = `${footerSurfaceClassName} px-3 transition-[background-color,transform] duration-150 ease-out hover:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-300 active:translate-y-px dark:hover:bg-neutral-900 dark:focus-visible:ring-neutral-600`;

export const FooterButton = ({ children, ...props }: ButtonProps) => {
  return (
    <Button as={props.as} className={footerButtonClassName} {...props}>
      {children}
    </Button>
  );
};
