@RestController
class OrderController {
    @PostMapping("/kt/orders")
    fun create(@RequestBody @Valid body: OrderRequest): Order = TODO()
}
data class OrderRequest(val sku: String, val qty: Int, val note: String? = null, val coupon: String = "NONE", val price: Double)
