# COPY SHOP — Netlify deployment package

This package contains the complete COPY SHOP website, a Netlify Function, and a Netlify Blobs-backed shared photo gallery.

## Recommended deployment

1. Unzip this package.
2. Put the extracted files in a GitHub/GitLab/Bitbucket repository.
3. In Netlify, choose **Add new project → Import an existing project** and select the repository.
4. Netlify reads `netlify.toml` automatically. Keep the detected settings:
   - Build command: `npm run build`
   - Publish directory: `public`
   - Functions directory: `netlify/functions`
5. Deploy. No database keys or environment variables are required; Netlify provisions the Blobs store automatically.

## Netlify CLI deployment

After unzipping, run:

```bash
corepack enable
pnpm install
pnpm dlx netlify-cli login
pnpm dlx netlify-cli init
pnpm dlx netlify-cli deploy --build --prod
```

## Important

Netlify's manual drag-and-drop publisher does not run build commands. Use Git import or the Netlify CLI so that the shared-gallery Function and Blobs dependency are deployed with the site.
