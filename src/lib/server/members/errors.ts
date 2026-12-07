/** An expected problem the administrator should read, such as "That email is already in use." */
export class DomainError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'DomainError';
	}
}
