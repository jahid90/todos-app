import fs from 'fs';
import path from 'path';

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const renovateConfig = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'renovate.json'), 'utf8'));
const clientPkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'client', 'package.json'), 'utf8'));
const buildGradle = fs.readFileSync(path.join(REPO_ROOT, 'service', 'build.gradle'), 'utf8');
const wrapperProps = fs.readFileSync(
    path.join(REPO_ROOT, 'service', 'gradle', 'wrapper', 'gradle-wrapper.properties'),
    'utf8'
);

const DEPRECATED_MATCHER_KEYS = [
    'matchPackagePrefixes',
    'matchPackagePatterns',
    'excludePackagePrefixes',
    'excludePackagePatterns',
];

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesPackageName(pattern, pkg) {
    if (pattern.startsWith('/') && pattern.endsWith('/')) {
        return new RegExp(pattern.slice(1, -1)).test(pkg);
    }
    if (pattern.includes('*')) {
        const regexStr = pattern
            .split('**')
            .map((part) => part.split('*').map(escapeRegex).join('[^/]*'))
            .join('.*');
        return new RegExp(`^${regexStr}$`).test(pkg);
    }
    return pattern === pkg;
}

function matchingGroupSlugs(rules, manager, pkg) {
    return rules
        .filter((rule) => rule.groupSlug)
        .filter((rule) => (rule.matchManagers || []).includes(manager))
        .filter((rule) => (rule.matchPackageNames || []).some((pattern) => matchesPackageName(pattern, pkg)))
        .map((rule) => rule.groupSlug);
}

function extractGradleArtifacts(gradleText) {
    const plugins = [...gradleText.matchAll(/id\s+['"]([^'"]+)['"]\s+version\s+['"][^'"]+['"]/g)].map((m) => m[1]);
    const deps = [
        ...gradleText.matchAll(/(?:implementation|compileOnly|annotationProcessor|testImplementation)\s+['"]([^:'"]+:[^:'"]+):[^'"]+['"]/g),
    ].map((m) => m[1]);
    return { plugins, deps };
}

describe('renovate.json configuration', () => {
    const rules = renovateConfig.packageRules || [];

    test('uses official schema and config:recommended instead of deprecated config:base', () => {
        expect(renovateConfig.$schema).toBe('https://docs.renovatebot.com/renovate-schema.json');
        expect(renovateConfig.extends).toContain('config:recommended');
        expect(renovateConfig.extends).not.toContain('config:base');
    });

    test('avoids deprecated matcher keys in packageRules', () => {
        for (const rule of rules) {
            for (const key of DEPRECATED_MATCHER_KEYS) {
                expect(rule).not.toHaveProperty(key);
            }
        }
    });

    test('automerge applies only to non-0.x minor and patch updates', () => {
        const automergeRules = rules.filter((rule) => rule.automerge === true);
        expect(automergeRules).toHaveLength(1);
        expect(automergeRules[0].matchUpdateTypes).toEqual(['minor', 'patch']);
        expect(automergeRules[0].matchUpdateTypes).not.toContain('major');
        expect(automergeRules[0].matchCurrentVersion).toBe('!/^0/');
    });

    test('defines all four group rules with non-empty groupName and unique groupSlug', () => {
        const groupRules = rules.filter((rule) => rule.groupSlug || rule.groupName);
        const slugs = groupRules.map((rule) => rule.groupSlug);
        expect(new Set(slugs).size).toBe(slugs.length);
        expect(slugs).toEqual(expect.arrayContaining(['mui', 'react-testing-library', 'eslint', 'gradle-spring']));
        expect(groupRules).toHaveLength(4);

        for (const rule of groupRules) {
            expect(typeof rule.groupName).toBe('string');
            expect(rule.groupName.trim().length).toBeGreaterThan(0);
            expect(Array.isArray(rule.matchManagers) && rule.matchManagers.length > 0).toBe(true);
            expect(Array.isArray(rule.matchPackageNames) && rule.matchPackageNames.length > 0).toBe(true);
        }
    });

    test('routes MUI packages exclusively to mui group', () => {
        const muiDeps = [
            ...Object.keys(clientPkg.dependencies || {}),
            ...Object.keys(clientPkg.devDependencies || {}),
        ].filter((name) => name.startsWith('@material-ui/') || name.startsWith('@mui/'));

        expect(muiDeps).toEqual(
            expect.arrayContaining(['@material-ui/core', '@material-ui/icons', '@material-ui/lab', '@mui/system'])
        );

        for (const pkg of [...muiDeps, '@mui/material', '@mui/icons-material']) {
            expect(matchingGroupSlugs(rules, 'npm', pkg)).toEqual(['mui']);
        }
    });

    test('routes React and Testing Library packages exclusively to react-testing-library group', () => {
        const expectedPackages = [
            'react',
            'react-dom',
            'react-scripts',
            '@testing-library/dom',
            '@testing-library/jest-dom',
            '@testing-library/react',
            '@testing-library/user-event',
            '@types/react',
            '@types/react-dom',
        ];

        for (const pkg of expectedPackages) {
            expect(matchingGroupSlugs(rules, 'npm', pkg)).toEqual(['react-testing-library']);
        }
    });

    test('routes ESLint packages exclusively to eslint group without colliding with React group', () => {
        for (const pkg of ['eslint', 'eslint-plugin-react', '@eslint/js', '@typescript-eslint/parser']) {
            expect(matchingGroupSlugs(rules, 'npm', pkg)).toEqual(['eslint']);
        }
    });

    test('does not match unrelated npm dependencies from client/package.json', () => {
        const unrelated = [
            'axios',
            'event-emitter3',
            'prop-types',
            'uuid',
            '@babel/core',
            '@babel/plugin-syntax-flow',
            '@babel/plugin-transform-react-jsx',
            'autoprefixer',
            'postcss',
            'typescript',
        ];
        const allClientDeps = new Set([
            ...Object.keys(clientPkg.dependencies || {}),
            ...Object.keys(clientPkg.devDependencies || {}),
        ]);

        for (const pkg of unrelated) {
            expect(allClientDeps.has(pkg)).toBe(true);
            expect(matchingGroupSlugs(rules, 'npm', pkg)).toEqual([]);
        }
    });

    test('routes Gradle wrapper and Spring plugins/dependencies exclusively to gradle-spring group', () => {
        expect(wrapperProps).toContain('services.gradle.org/distributions/gradle-');
        expect(matchingGroupSlugs(rules, 'gradle-wrapper', 'gradle')).toEqual(['gradle-spring']);

        const { plugins, deps } = extractGradleArtifacts(buildGradle);
        const springPlugins = plugins.filter((p) => p.startsWith('org.springframework') || p.startsWith('io.spring.'));
        const springDeps = deps.filter((d) => d.startsWith('org.springframework') || d.startsWith('io.spring.'));

        expect(springPlugins).toEqual(
            expect.arrayContaining(['org.springframework.boot', 'io.spring.dependency-management'])
        );
        expect(springDeps).toEqual(
            expect.arrayContaining([
                'org.springframework.boot:spring-boot-starter-data-mongodb',
                'org.springframework.boot:spring-boot-starter-web',
                'org.springframework.boot:spring-boot-starter-cache',
                'org.springframework.boot:spring-boot-starter-actuator',
                'org.springframework.boot:spring-boot-starter-test',
            ])
        );

        for (const pkg of [...springPlugins, ...springDeps]) {
            expect(matchingGroupSlugs(rules, 'gradle', pkg)).toEqual(['gradle-spring']);
        }

        expect(matchingGroupSlugs(rules, 'gradle', 'com.google.cloud.tools.jib')).toEqual([]);
        expect(matchingGroupSlugs(rules, 'gradle', 'org.projectlombok:lombok')).toEqual([]);
    });
});
