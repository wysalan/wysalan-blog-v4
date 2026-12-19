import { defineHastPlugin } from 'satteri'

export default defineHastPlugin({
	name: 'table-wrapper',
	element: {
		filter: ['table'],
		visit(node, ctx) {
			ctx.wrapNode(node, {
				type: 'element',
				tagName: 'div',
				properties: { className: ['overflow-x-auto'] },
				children: [],
			})
		},
	},
})
