import { cp } from 'fs/promises';

await Promise.all([
	cp('.gitignore', './dist/.gitignore'),
	new Promise((resolve, reject) => {
		cp('CHANGELOG.md', './dist/CHANGELOG.md')
			.then(resolve)
			.catch((error) => {
				if (error.code === 'ENOENT') {
					resolve();
				} else {
					reject(error);
				}
			});
	}),
	cp('LICENSE', './dist/LICENSE'),
	cp('package.json', './dist/package.json'),
	cp('README.md', './dist/README.md'),
]);
