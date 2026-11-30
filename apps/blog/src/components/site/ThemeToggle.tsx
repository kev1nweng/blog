import { MoonIcon, SunIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type Theme = 'light' | 'dark' | 'system';

interface Props {
	labels: { theme: string; light: string; dark: string; system: string };
}

declare global {
	interface Window {
		__setTheme?: (theme: Theme) => void;
	}
}

/** The theme itself is applied before first paint by the inline script in `BaseHead`. */
export default function ThemeToggle({ labels }: Props) {
	const [theme, setTheme] = useState<Theme>('system');

	useEffect(() => {
		setTheme((document.documentElement.dataset.theme as Theme) ?? 'system');
	}, []);

	return (
		<DropdownMenu>
			<DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={labels.theme} />}>
				<SunIcon className="dark:hidden" />
				<MoonIcon className="hidden dark:block" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-36 min-w-36">
				<DropdownMenuRadioGroup
					value={theme}
					onValueChange={(value: Theme) => {
						setTheme(value);
						window.__setTheme?.(value);
					}}
				>
					<DropdownMenuRadioItem value="light">{labels.light}</DropdownMenuRadioItem>
					<DropdownMenuRadioItem value="dark">{labels.dark}</DropdownMenuRadioItem>
					<DropdownMenuRadioItem value="system">{labels.system}</DropdownMenuRadioItem>
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
