import { SearchIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
	Command,
	CommandDialog,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandShortcut,
} from '@/components/ui/command';
import { Kbd } from '@/components/ui/kbd';

export interface SearchEntry {
	title: string;
	description: string;
	url: string;
	date: string;
	tags: string[];
}

interface Props {
	posts: SearchEntry[];
	labels: { search: string; placeholder: string; empty: string; posts: string };
}

export default function Search({ posts, labels }: Props) {
	const [open, setOpen] = useState(false);

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'k' && (event.metaKey || event.ctrlKey)) {
				event.preventDefault();
				setOpen((o) => !o);
			}
		};
		document.addEventListener('keydown', onKey);
		return () => document.removeEventListener('keydown', onKey);
	}, []);

	return (
		<>
			<Button
				variant="outline"
				size="sm"
				onClick={() => setOpen(true)}
				aria-label={labels.search}
				className="text-muted-foreground max-sm:size-8 max-sm:p-0 sm:w-44 sm:justify-between sm:pr-1"
			>
				<span className="flex items-center gap-2">
					<SearchIcon />
					<span className="max-sm:sr-only">{labels.search}</span>
				</span>
				<Kbd className="max-sm:hidden">⌘K</Kbd>
			</Button>
			<CommandDialog open={open} onOpenChange={setOpen} title={labels.search} description={labels.placeholder}>
				<Command>
					<CommandInput placeholder={labels.placeholder} />
					<CommandList>
						<CommandEmpty>{labels.empty}</CommandEmpty>
						<CommandGroup heading={labels.posts}>
							{posts.map((post) => (
								<CommandItem
									key={post.url}
									value={post.url}
									keywords={[post.title, post.description, ...post.tags]}
									onSelect={() => {
										window.location.href = post.url;
									}}
								>
									<span className="truncate">{post.title}</span>
									<CommandShortcut className="shrink-0 font-normal tracking-normal tabular-nums">{post.date}</CommandShortcut>
								</CommandItem>
							))}
						</CommandGroup>
					</CommandList>
				</Command>
			</CommandDialog>
		</>
	);
}
