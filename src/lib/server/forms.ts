/** Reads a text field from form data. File uploads and missing fields become an empty string. */
export function formString(form: FormData, name: string): string {
	const v = form.get(name);
	return typeof v === 'string' ? v : '';
}
