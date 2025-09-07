import { defineConfig, globalIgnores } from 'eslint/config';
import eslintConfigPrettier from 'eslint-config-prettier';
import globals from 'globals';
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default defineConfig(
	globalIgnores(['dist/*']),
	js.configs.recommended,
	tseslint.configs.strictTypeChecked,
	eslintConfigPrettier,

	{
		languageOptions: {
			globals: { ...globals.node },
			ecmaVersion: 'latest',
			sourceType: 'module',

			parserOptions: {
				ecmaFeatures: { impliedStrict: true },

				projectService: {
					allowDefaultProject: [
						'eslint.config.mjs',
						'prepare-package.mjs',
					],
				},
				tsconfigRootDir: import.meta.dirname,
			},
		},

		rules: {
			curly: 'error',
			'sort-imports': ['warn'],

			'@typescript-eslint/consistent-type-imports': 'error',
			'@typescript-eslint/no-unused-vars': 'warn',
		},
	},
);
