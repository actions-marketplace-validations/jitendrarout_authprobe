package demo

import org.springframework.web.bind.annotation.*
import jakarta.validation.Valid

@RestController
@RequestMapping("/api/orders")
class OrderController {
    @GetMapping("/{id}")
    fun get(@PathVariable id: Long): Order = TODO()

    @PostMapping
    fun create(@Valid @RequestBody body: OrderRequest): Order = TODO()

    @PatchMapping("/{id}")
    fun patch(@PathVariable id: Long, @RequestBody body: OrderPatch): Order = TODO()
}

data class OrderRequest(val sku: String, val qty: Int, val note: String? = null, val coupon: String = "NONE")
data class OrderPatch(val status: OrderStatus, val note: String? = null)
enum class OrderStatus { OPEN, SHIPPED, CANCELLED }
data class Order(val id: Long, val sku: String)
