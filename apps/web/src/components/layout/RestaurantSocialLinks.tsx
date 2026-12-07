import { restaurantSocials } from '@/lib/restaurant';

const socialIconPaths = {
  telegram: 'M21.5 3.8 2.8 11c-.8.3-.8.8-.1 1l4.8 1.5 1.8 5.4c.2.6.1.8.8.8.5 0 .7-.2.9-.4l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.9l3.1-14.8c.3-1.3-.5-1.8-1.3-1.3ZM8.1 13l10.7-6.7c.5-.3.9-.1.5.2l-8.8 8-.4 3.5L8.1 13Z',
  whatsapp: 'M12 2a9.9 9.9 0 0 0-8.6 14.8L2 22l5.3-1.4A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3.1.8.8-3-.2-.3a8.2 8.2 0 1 1 7 3.8Zm4.5-6.1c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.2.2-.3.2-.5.1a6.7 6.7 0 0 1-3.4-3c-.1-.2 0-.4.1-.5l.5-.6c.1-.2.2-.3.2-.5l-.8-1.9c-.2-.5-.4-.5-.7-.5h-.4c-.2 0-.5.1-.7.4-.3.2-1 1-1 2.2s.9 2.4 1 2.5c.2.2 1.8 2.7 4.4 3.8 2.5 1 3.1.7 3.7.7.6-.1 1.5-.7 1.7-1.4.2-.7.2-1.2.1-1.3-.1-.1-.3-.2-.6-.3Z',
  vk: 'M13.1 18.5c-6 0-9.5-4.1-9.6-11h3c.1 5 2.3 7 4 7.5V7.5h2.8v4.3c1.7-.2 3.4-2.1 4-4.3h2.8c-.4 2.7-2.4 4.6-3.9 5.4 1.5.7 3.8 2.4 4.6 5.6h-3.1a5.9 5.9 0 0 0-4.4-4.2v4.2h-.2Z',
};

export function RestaurantSocialLinks({ className }: { className?: string }) {
  return (
    <ul className={className}>
      {restaurantSocials.map(({ name, href, icon }) => (
        <li key={href}>
          <a href={href} target="_blank" rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-current/20 px-3 text-sm font-medium hover:underline">
            <svg aria-hidden="true" className="size-4 shrink-0" fill="currentColor" viewBox="0 0 24 24">
              <path d={socialIconPaths[icon]} />
            </svg>
            {name}
          </a>
        </li>
      ))}
    </ul>
  );
}
