package com.example.srihomeoclinic

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.srihomeoclinic.ui.theme.SriTheme

@Composable
fun ClinicalHairlineCard(
    modifier: Modifier = Modifier,
    borderColor: Color? = null,
    containerColor: Color? = null,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val colors = SriTheme.colors
    val shape = RoundedCornerShape(10.dp)
    val cardModifier = modifier
        .clip(shape)
        .let { if (onClick != null) it.clickable(onClick = onClick) else it }

    Surface(
        modifier = cardModifier,
        shape = shape,
        color = containerColor ?: colors.card,
        border = BorderStroke(1.dp, borderColor ?: colors.border),
        tonalElevation = 0.dp,
        shadowElevation = 0.dp
    ) {
        Column(modifier = Modifier.fillMaxWidth(), content = content)
    }
}

@Composable
fun ClinicalStatusBadge(
    text: String,
    toneColor: Color,
    bgColor: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(8.dp),
        color = bgColor,
        border = BorderStroke(1.dp, toneColor.copy(alpha = 0.35f))
    ) {
        Text(
            text = text,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
            color = toneColor,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
fun QueueStatusBadge(status: String) {
    val colors = SriTheme.colors
    val (fg, bg) = when (status) {
        "In Consultation", "Verified & Approved" -> colors.primary to colors.accent
        "Prescription Ready", "Completed", "Delivered", "Approved", "Paid", "Resolved", "Closed", "Open" ->
            colors.success to colors.successBg
        "Booked", "Dispatched", "Out for Delivery", "Delivery Fee Paid", "In Progress", "Rescheduled" ->
            colors.info to colors.infoBg
        "Waiting", "Packed", "Preparing Remedies", "Request Received", "Pending", "Call Not Answered",
        "Partially Paid", "Submitted", "Waiting for Patient", "Paused" ->
            colors.warning to colors.warningBg
        "No-Show", "Cancelled", "Declined", "Rejected", "Urgent", "Deactivated", "Hidden" ->
            colors.crimson to colors.crimson.copy(alpha = 0.12f)
        else -> colors.mutedForeground to colors.secondary
    }
    ClinicalStatusBadge(text = status, toneColor = fg, bgColor = bg)
}

@Composable
fun ClinicalKpiCard(
    label: String,
    value: String,
    meta: String,
    icon: ImageVector,
    modifier: Modifier = Modifier,
    valueColor: Color? = null,
    onClick: (() -> Unit)? = null
) {
    val colors = SriTheme.colors
    ClinicalHairlineCard(modifier = modifier, onClick = onClick) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = label,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium,
                    color = colors.mutedForeground,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = colors.primary,
                    modifier = Modifier.size(15.dp)
                )
            }
            Text(
                text = value,
                fontSize = 20.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
                color = valueColor ?: colors.foreground
            )
            Text(
                text = meta,
                fontSize = 11.sp,
                color = colors.mutedForeground,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun HorizonDomeThemeToggle(
    isDark: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier
) {
    val colors = SriTheme.colors
    var rotationTurns by remember { mutableIntStateOf(if (isDark) 1 else 0) }
    LaunchedEffect(isDark) {
        if ((rotationTurns % 2 == 1) != isDark) {
            rotationTurns += 1
        }
    }
    val rotationDeg by animateFloatAsState(
        targetValue = rotationTurns * 180f,
        animationSpec = tween(durationMillis = 520),
        label = "horizonDomeRotation"
    )

    Surface(
        modifier = modifier
            .height(34.dp)
            .clip(RoundedCornerShape(8.dp))
            .clickable(onClick = onToggle),
        shape = RoundedCornerShape(8.dp),
        color = colors.surface,
        border = BorderStroke(1.dp, colors.border)
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Canvas(modifier = Modifier.size(width = 30.dp, height = 16.dp)) {
                val w = size.width
                val h = size.height
                clipRect(left = 0f, top = 0f, right = w, bottom = h) {
                    val cx = w / 2f
                    val cy = h
                    rotate(degrees = rotationDeg, pivot = Offset(cx, cy)) {
                        drawCircle(
                            color = Color(0xFFF6EFE0),
                            radius = w * 0.55f,
                            center = Offset(cx, cy)
                        )
                        clipRect(left = -w, top = cy, right = w * 2f, bottom = cy + w) {
                            drawCircle(
                                color = Color(0xFF1F1C18),
                                radius = w * 0.55f,
                                center = Offset(cx, cy)
                            )
                        }
                        drawCircle(
                            color = Color(0xFFB58A4A),
                            radius = 4.2.dp.toPx(),
                            center = Offset(cx + 4.dp.toPx(), cy - 8.dp.toPx())
                        )
                        drawCircle(
                            color = Color(0xFFE0BE63),
                            radius = 4.2.dp.toPx(),
                            center = Offset(cx - 4.dp.toPx(), cy + 8.dp.toPx())
                        )
                        drawCircle(
                            color = Color(0xFF1F1C18),
                            radius = 3.2.dp.toPx(),
                            center = Offset(cx - 2.3.dp.toPx(), cy + 7.dp.toPx())
                        )
                    }
                }
                drawLine(
                    brush = Brush.horizontalGradient(
                        listOf(Color.Transparent, colors.primary, Color.Transparent)
                    ),
                    start = Offset(0f, h - 0.5.dp.toPx()),
                    end = Offset(w, h - 0.5.dp.toPx()),
                    strokeWidth = 1.6.dp.toPx(),
                    cap = StrokeCap.Round
                )
            }
        }
    }
}

@Composable
fun ClinicTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    leadingIcon: ImageVector? = null,
    trailingContent: (@Composable () -> Unit)? = null,
    singleLine: Boolean = true,
    minLines: Int = 1,
    visualTransformation: VisualTransformation = VisualTransformation.None
) {
    val colors = SriTheme.colors
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label, fontSize = 12.sp) },
        placeholder = placeholder?.let {
            { Text(it, fontSize = 13.sp, color = colors.mutedForeground.copy(alpha = 0.7f)) }
        },
        leadingIcon = leadingIcon?.let {
            { Icon(it, contentDescription = null, tint = colors.mutedForeground, modifier = Modifier.size(18.dp)) }
        },
        trailingIcon = trailingContent,
        modifier = modifier,
        singleLine = singleLine,
        minLines = minLines,
        shape = RoundedCornerShape(10.dp),
        visualTransformation = visualTransformation,
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = colors.primary,
            unfocusedBorderColor = colors.inputBorder,
            focusedContainerColor = colors.background.copy(alpha = 0.65f),
            unfocusedContainerColor = colors.background.copy(alpha = 0.45f),
            focusedTextColor = colors.foreground,
            unfocusedTextColor = colors.foreground,
            focusedLabelColor = colors.primary,
            unfocusedLabelColor = colors.mutedForeground,
            cursorColor = colors.primary
        )
    )
}

@Composable
fun WellnessTrendLineChart(
    entries: List<DailyWellnessEntry>,
    modifier: Modifier = Modifier
) {
    val colors = SriTheme.colors
    val points = remember(entries) { entries.map { it.compositePercent.toFloat() } }

    ClinicalHairlineCard(modifier = modifier) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "Constitutional Health Trend",
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = colors.foreground
                    )
                    Text(
                        text = "${entries.size} check-ins recorded",
                        fontSize = 11.sp,
                        color = colors.mutedForeground
                    )
                }
                val latestScore = entries.lastOrNull()?.compositePercent ?: 80
                Text(
                    text = "$latestScore%",
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    color = colors.primary
                )
            }

            if (points.size >= 2) {
                Canvas(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(92.dp)
                ) {
                    val w = size.width
                    val h = size.height
                    val padTop = 10.dp.toPx()
                    val padBottom = 10.dp.toPx()
                    val chartH = (h - padTop - padBottom).coerceAtLeast(1f)
                    val maxP = 100f
                    val minP = 0f

                    listOf(0.25f, 0.5f, 0.75f).forEach { frac ->
                        val gy = padTop + chartH * frac
                        drawLine(
                            color = colors.border.copy(alpha = 0.55f),
                            start = Offset(0f, gy),
                            end = Offset(w, gy),
                            strokeWidth = 1.dp.toPx()
                        )
                    }

                    val stepX = w / (points.size - 1).coerceAtLeast(1)
                    val linePath = Path()
                    val areaPath = Path()
                    val coords = points.mapIndexed { idx, value ->
                        val norm = ((value - minP) / (maxP - minP)).coerceIn(0f, 1f)
                        Offset(
                            x = idx * stepX,
                            y = padTop + chartH * (1f - norm)
                        )
                    }

                    coords.forEachIndexed { idx, pt ->
                        if (idx == 0) {
                            linePath.moveTo(pt.x, pt.y)
                            areaPath.moveTo(pt.x, h - padBottom)
                            areaPath.lineTo(pt.x, pt.y)
                        } else {
                            linePath.lineTo(pt.x, pt.y)
                            areaPath.lineTo(pt.x, pt.y)
                        }
                    }
                    areaPath.lineTo(coords.last().x, h - padBottom)
                    areaPath.close()

                    drawPath(
                        path = areaPath,
                        brush = Brush.verticalGradient(
                            colors = listOf(
                                colors.primary.copy(alpha = 0.24f),
                                colors.primary.copy(alpha = 0.01f)
                            )
                        )
                    )
                    drawPath(
                        path = linePath,
                        color = colors.primary,
                        style = Stroke(width = 2.4.dp.toPx(), cap = StrokeCap.Round)
                    )
                    coords.forEach { pt ->
                        drawCircle(color = colors.card, radius = 4.dp.toPx(), center = pt)
                        drawCircle(color = colors.primary, radius = 2.6.dp.toPx(), center = pt)
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                entries.takeLast(4).forEach { e ->
                    Text(
                        text = e.dateLabel,
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        color = colors.mutedForeground
                    )
                }
            }
        }
    }
}

@Composable
fun AdminRevenueBarChartCard(
    todayCollected: Int,
    couriersCount: Int,
    modifier: Modifier = Modifier
) {
    val colors = SriTheme.colors
    val days = remember(todayCollected, couriersCount) {
        listOf(
            Triple("Mon", 1850, 750),
            Triple("Tue", 2200, 900),
            Triple("Wed", 1500, 650),
            Triple("Thu", 2550, 1100),
            Triple("Fri", 2100, 850),
            Triple("Sat", 2800, 1250),
            Triple("Today", todayCollected.coerceAtLeast(850), (couriersCount * 420).coerceAtLeast(420))
        )
    }
    val maxVal = remember(days) {
        days.maxOf { maxOf(it.second, it.third) }.coerceAtLeast(1000).toFloat()
    }

    ClinicalHairlineCard(modifier = modifier) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(
                text = "7-Day Revenue Breakdown (INR)",
                fontWeight = FontWeight.Bold,
                fontSize = 15.sp,
                color = colors.foreground
            )
            Text(
                text = "Daily consultation fees vs pharmacy doorstep remedy orders",
                fontSize = 11.5.sp,
                color = colors.mutedForeground
            )
            HorizontalDivider(color = colors.border)

            Canvas(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(124.dp)
            ) {
                val w = size.width
                val h = size.height
                val barGroupW = w / days.size
                val barW = (barGroupW * 0.28f).coerceAtMost(14.dp.toPx())

                listOf(0.25f, 0.5f, 0.75f, 1f).forEach { frac ->
                    val y = h * (1f - frac)
                    drawLine(
                        color = colors.border.copy(alpha = 0.55f),
                        start = Offset(0f, y),
                        end = Offset(w, y),
                        strokeWidth = 1.dp.toPx()
                    )
                }

                days.forEachIndexed { idx, (_, consultAmt, pharmAmt) ->
                    val center = idx * barGroupW + barGroupW / 2f
                    val h1 = (consultAmt / maxVal) * (h - 6.dp.toPx())
                    val h2 = (pharmAmt / maxVal) * (h - 6.dp.toPx())

                    drawRoundRect(
                        color = colors.chartGold,
                        topLeft = Offset(center - barW - 2.dp.toPx(), h - h1),
                        size = Size(barW, h1),
                        cornerRadius = CornerRadius(3.dp.toPx(), 3.dp.toPx())
                    )
                    drawRoundRect(
                        color = colors.chartGreen,
                        topLeft = Offset(center + 2.dp.toPx(), h - h2),
                        size = Size(barW, h2),
                        cornerRadius = CornerRadius(3.dp.toPx(), 3.dp.toPx())
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                days.forEach { (label, _, _) ->
                    Text(
                        text = label,
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        color = if (label == "Today") colors.primary else colors.mutedForeground,
                        fontWeight = if (label == "Today") FontWeight.Bold else FontWeight.Normal
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                LegendDot(color = colors.chartGold, label = "Consultations")
                LegendDot(color = colors.chartGreen, label = "Pharmacy Orders")
            }
        }
    }
}

@Composable
fun PipelineDonutChartCard(
    title: String,
    subtitle: String,
    completedCount: Int,
    activeCount: Int,
    missedCount: Int,
    modifier: Modifier = Modifier
) {
    val colors = SriTheme.colors
    val total = (completedCount + activeCount + missedCount).coerceAtLeast(1)

    ClinicalHairlineCard(modifier = modifier) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(text = title, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = colors.foreground)
            Text(text = subtitle, fontSize = 11.5.sp, color = colors.mutedForeground)
            HorizontalDivider(color = colors.border)

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Box(contentAlignment = Alignment.Center, modifier = Modifier.size(104.dp)) {
                    Canvas(modifier = Modifier.fillMaxSize().padding(6.dp)) {
                        val strokeW = 14.dp.toPx()
                        val sweepCompleted = (completedCount.toFloat() / total) * 360f
                        val sweepActive = (activeCount.toFloat() / total) * 360f
                        val sweepMissed = (missedCount.toFloat() / total) * 360f
                        var startAngle = -90f

                        if (sweepCompleted > 0f) {
                            drawArc(
                                color = colors.chartGreen,
                                startAngle = startAngle,
                                sweepAngle = (sweepCompleted - 3f).coerceAtLeast(2f),
                                useCenter = false,
                                style = Stroke(width = strokeW, cap = StrokeCap.Butt)
                            )
                            startAngle += sweepCompleted
                        }
                        if (sweepActive > 0f) {
                            drawArc(
                                color = colors.chartGold,
                                startAngle = startAngle,
                                sweepAngle = (sweepActive - 3f).coerceAtLeast(2f),
                                useCenter = false,
                                style = Stroke(width = strokeW, cap = StrokeCap.Butt)
                            )
                            startAngle += sweepActive
                        }
                        if (sweepMissed > 0f) {
                            drawArc(
                                color = colors.chartCrimson,
                                startAngle = startAngle,
                                sweepAngle = (sweepMissed - 3f).coerceAtLeast(2f),
                                useCenter = false,
                                style = Stroke(width = strokeW, cap = StrokeCap.Butt)
                            )
                        }
                    }
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            text = "${completedCount + activeCount + missedCount}",
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Bold,
                            fontSize = 17.sp,
                            color = colors.foreground
                        )
                        Text(
                            text = "Total",
                            fontSize = 10.sp,
                            color = colors.mutedForeground
                        )
                    }
                }

                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    DonutLegendRow(colors.chartGreen, "Completed / Rx Ready", completedCount)
                    DonutLegendRow(colors.chartGold, "Active / Waiting", activeCount)
                    DonutLegendRow(colors.chartCrimson, "Missed / Cancelled", missedCount)
                }
            }
        }
    }
}

@Composable
private fun DonutLegendRow(dotColor: Color, label: String, count: Int) {
    val colors = SriTheme.colors
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(dotColor))
            Text(text = label, fontSize = 11.5.sp, color = colors.foreground)
        }
        Text(
            text = "$count",
            fontSize = 12.sp,
            fontFamily = FontFamily.Monospace,
            fontWeight = FontWeight.Bold,
            color = colors.foreground
        )
    }
}

@Composable
fun LegendDot(color: Color, label: String) {
    val colors = SriTheme.colors
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(color))
        Text(text = label, fontSize = 11.sp, color = colors.mutedForeground)
    }
}

@Composable
fun DetailRow(label: String, value: String) {
    val colors = SriTheme.colors
    Column(modifier = Modifier.padding(vertical = 2.dp)) {
        Text(text = label, fontSize = 10.5.sp, color = colors.mutedForeground)
        Text(text = value, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = colors.foreground)
    }
}
