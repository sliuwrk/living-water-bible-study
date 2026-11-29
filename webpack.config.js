const path = require('path');

module.exports = (env, argv) => {
    const isProd = argv.mode === 'production';

    return {
        mode: isProd ? 'production' : 'development',

        entry: './js/site.js',

        output: {
            path: path.resolve(__dirname, 'js'),
            filename: 'lwbs.min.js',
            publicPath: '/js/',
            chunkFilename: '[id].[contenthash:8].js'
        },

        devtool: isProd ? false : 'source-map',

        optimization: {
            minimize: isProd
        }
    };
};