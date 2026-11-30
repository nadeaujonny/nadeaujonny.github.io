#################################################
## Exploratory Data Analysis and Visualization (450.2)
## Individual Project: Do Expensive Colleges Pay Off?
## Jonny Nadeau
##
## 1. Read in the data
## 2. Keep the columns we need
## 3. Cleaning: filters, text codes, missing data, a broken variable
## 4. Summary statistics of the key variables
## 5. Boxplots, histograms, and bar plots (new variables, not used in Homework 3)
## 6. Scatter plot + regression: cost vs. earnings by school type
## 7. Extra graph 1: sticker price vs. net price by school type
## 8. Extra graph 2: Pell share vs. earnings (with abline cut-offs)
## 9. Extra graph 3: debt compared with earnings by school type
#################################################

## Turn off scientific notation so axis labels read 100000, not 1e+05
options(scipen = 999)

## Data source: U.S. Department of Education, College Scorecard
## https://collegescorecard.ed.gov/data/
## File: Most-Recent-Cohorts-Institution.csv (one row per college)

## Set this to the folder where you saved the CSV
setwd("C:/UCLA_Extension/450.2")



##### 1. Read in the data #####
scorecard <- read.csv("Most-Recent-Cohorts-Institution.csv", header = T)
dim(scorecard)		## 6,273 colleges and 3,308 variables



##### 2. Keep only the columns we need #####
## INSTNM          college name
## STABBR          state
## CONTROL         1 = public, 2 = private nonprofit, 3 = private for-profit
## REGION          1-8 = the 50 states + DC (0 = service academies, 9 = outlying territories)
## LOCALE          11-13 = city, 21-23 = suburb, 31-33 = town, 41-43 = rural
## PREDDEG         predominant degree awarded (3 = bachelor's)
## UGDS            number of undergraduate students
## COSTT4_A        average yearly cost of attendance ("sticker price": tuition, fees, housing, books)
## NPT4_PUB        average net price at public colleges (cost after grants and scholarships)
## NPT4_PRIV       average net price at private colleges
## C150_4          share of first-time, full-time students who finish within 6 years
## MD_EARN_WNE_P10 median earnings 10 years after entry (federal-aid students only)
## PCTPELL         share of undergraduates receiving a Pell grant (a measure of low-income students)
## GRAD_DEBT_MDN   median federal loan debt of students who graduated
## COUNT_NWNE_P10  number of former students not working (and not in school) 10 years after entry
## COUNT_WNE_P10   number of former students working (and not in school) 10 years after entry

keepcols <- c("INSTNM", "STABBR", "CONTROL", "REGION", "LOCALE", "PREDDEG", "UGDS",
	"COSTT4_A", "NPT4_PUB", "NPT4_PRIV", "C150_4", "MD_EARN_WNE_P10", "PCTPELL",
	"GRAD_DEBT_MDN", "COUNT_NWNE_P10", "COUNT_WNE_P10")

colleges <- scorecard[, keepcols]
remove(scorecard)		## the full file is large -- free up memory



##### 3. Cleaning #####

## Filter 1: keep schools that mainly award bachelor's degrees (four-year colleges)
colleges <- colleges[colleges$PREDDEG == 3, ]
dim(colleges)		## 1,947 colleges

## Filter 2: keep the 50 states + DC
colleges <- colleges[colleges$REGION %in% 1:8, ]
dim(colleges)		## 1,901 colleges


## Text codes: median debt read in as character because suppressed values are coded "PS"
## (like the "*" in poverty.xls)
str(colleges$GRAD_DEBT_MDN)
sum(colleges$GRAD_DEBT_MDN == "PS", na.rm = T)		## 156 colleges coded "PS"
head(as.numeric(colleges$GRAD_DEBT_MDN))		## check BEFORE replacing ("NAs introduced by coercion" is expected)
colleges$GRAD_DEBT_MDN <- as.numeric(colleges$GRAD_DEBT_MDN)


## Net price is stored in two columns (one for public, one for private colleges).
## Each college only has a value in one of them, so combine them into a single column
colleges$netprice <- ifelse(is.na(colleges$NPT4_PUB), colleges$NPT4_PRIV, colleges$NPT4_PUB)


## A variable I checked and decided NOT to use: percent of former students not working
## 10 years after entry. In most states the typical college is around 12-20%, but in
## seven northeastern states the typical college shows 50-90% -- not believable.
colleges$notworking <- 100 * colleges$COUNT_NWNE_P10 /
	(colleges$COUNT_NWNE_P10 + colleges$COUNT_WNE_P10)
notwork_state <- aggregate(notworking ~ STABBR, data = colleges, FUN = median)
notwork_state[order(notwork_state$notworking, decreasing = T), ][1:10, ]
## NH, ME, MA, RI, CT, VT, and NY all have medians above 50% -- a reporting problem,
## so this variable is dropped rather than deleting every college in those states
colleges$notworking <- NULL


## Missing data in the variables I use
usevars <- c("UGDS", "COSTT4_A", "netprice", "C150_4", "MD_EARN_WNE_P10",
	"PCTPELL", "GRAD_DEBT_MDN", "LOCALE")
colSums(is.na(colleges[, usevars]))

## Is earnings missing at random? Compare enrollment of colleges with and without earnings
summary(colleges$UGDS[is.na(colleges$MD_EARN_WNE_P10)])		## median about 112 students
summary(colleges$UGDS[!is.na(colleges$MD_EARN_WNE_P10)])	## median about 1,746 students
## Missing earnings is concentrated in very small colleges, so it is NOT missing completely
## at random. Deleting these rows tilts the sample toward larger colleges (a limitation).

## Delete rows missing any variable I use
colleges <- colleges[complete.cases(colleges[, usevars]), ]
dim(colleges)		## 1,562 colleges

## Remove colleges reporting exactly 0% or 100% completion (tiny or unusual cohorts,
## so the rate is not a reliable measure)
colleges <- colleges[colleges$C150_4 > 0 & colleges$C150_4 < 1, ]
dim(colleges)		## final: 1,546 colleges


## Readable names and units
colleges$cost       <- colleges$COSTT4_A
colleges$completion <- colleges$C150_4 * 100		## percent
colleges$earnings   <- colleges$MD_EARN_WNE_P10
colleges$pell       <- colleges$PCTPELL * 100		## percent
colleges$debt       <- colleges$GRAD_DEBT_MDN
colleges$enroll     <- colleges$UGDS

## Debt as a percent of one year's earnings (how heavy the debt is compared with pay)
colleges$debtratio  <- 100 * colleges$debt / colleges$earnings

## Thousands of dollars -- easier to read in the regression equation
colleges$cost_k     <- colleges$cost / 1000
colleges$earnings_k <- colleges$earnings / 1000

## Categorical variables
colleges$type <- factor(colleges$CONTROL, levels = c(1, 2, 3),
	labels = c("Public", "Private Nonprofit", "For-Profit"))

## LOCALE: first digit is the type of place (1 = city, 2 = suburb, 3 = town, 4 = rural)
colleges$locale <- cut(colleges$LOCALE, breaks = c(10, 20, 30, 40, 50),
	labels = c("City", "Suburb", "Town", "Rural"))

## Keep the cleaned columns and save the dataset (upload this file)
colleges <- colleges[, c("INSTNM", "STABBR", "type", "locale", "enroll", "cost", "netprice",
	"completion", "earnings", "pell", "debt", "debtratio", "cost_k", "earnings_k")]
write.csv(colleges, "project_colleges_clean.csv", row.names = F)


## Colors and point types used throughout: one per school type
typecol  <- c(rgb(0, 0, 1, 0.35), rgb(1, 0, 0, 0.35), rgb(0, 0.6, 0, 0.6))
solidcol <- c("blue", "red", "darkgreen")
typepch  <- c(16, 17, 15)



##### 4. Summary statistics of the key variables #####
summary(colleges)
table(colleges$type)
table(colleges$locale)

## Means by school type (these go in a formatted table on the slides)
aggregate(cbind(cost, netprice, earnings, completion, pell, debt) ~ type,
	data = colleges, FUN = mean)
aggregate(cbind(cost, netprice, earnings, completion, pell, debt) ~ type,
	data = colleges, FUN = median)



##### 5. Boxplots, histograms, and bar plots (new variables) #####
## Homework 3 used cost, completion, earnings, school type, and region.
## Here: net price, Pell share, and debt, grouped by locale (city/suburb/town/rural).
loccol <- c("steelblue", "darkseagreen", "khaki", "tan")

## Boxplots
boxplot(netprice / 1000 ~ locale, data = colleges, col = loccol, las = 1,
	main = "Net Price by Location", xlab = "", ylab = "Net Price per Year ($ thousands)")
boxplot(pell ~ locale, data = colleges, col = loccol, las = 1,
	main = "Share of Students Receiving Pell Grants by Location",
	xlab = "", ylab = "Students with Pell Grants (%)")
boxplot(debt / 1000 ~ locale, data = colleges, col = loccol, las = 1,
	main = "Median Graduate Debt by Location", xlab = "", ylab = "Median Debt ($ thousands)")

## Histograms with density curves (freq = F so the curve and bars share a scale)
hist(colleges$netprice / 1000, breaks = seq(0, 60, 2.5), freq = F, col = "steelblue",
	border = "white", las = 1, main = "Net Price (After Grants)",
	xlab = "Net Price per Year ($ thousands)")
lines(density(colleges$netprice / 1000), lwd = 2)

hist(colleges$pell, breaks = seq(0, 100, 5), freq = F, col = "steelblue",
	border = "white", las = 1, main = "Share of Students Receiving Pell Grants",
	xlab = "Students with Pell Grants (%)")
lines(density(colleges$pell), lwd = 2)

hist(colleges$debt / 1000, breaks = seq(0, 45, 2.5), freq = F, col = "steelblue", ylim = c(0, 0.14),
	border = "white", las = 1, main = "Median Debt of Graduates",
	xlab = "Median Debt ($ thousands)")
lines(density(colleges$debt / 1000), lwd = 2)
## Sharp drop just above $27K: that is the four-year federal loan limit for dependent
## undergraduates ($5.5K + $6.5K + $7.5K + $7.5K), so median debt rarely goes past it

## Bar plot: count of colleges by location
loctab <- table(colleges$locale)
barplot(loctab, col = loccol, las = 1, ylim = c(0, max(loctab) * 1.15),
	main = "Number of Colleges by Location", ylab = "Number of Colleges")

## Bar plot: average net price by location
avgnet <- aggregate(netprice ~ locale, data = colleges, FUN = mean)
barplot(avgnet$netprice / 1000, names.arg = avgnet$locale, col = loccol, las = 1,
	ylim = c(0, 30), main = "Average Net Price by Location",
	ylab = "Average Net Price ($ thousands)")



##### 6. Scatter plot + regression: cost vs. earnings #####
## x = cost (comes first: the price of the college)
## y = earnings (the outcome we think may be related to cost)

## Quick look at the shape: is the relationship roughly a straight line?
plot(colleges$cost_k, colleges$earnings_k)
smooth <- smooth.spline(colleges$cost_k, colleges$earnings_k, spar = 1)
lines(smooth, col = "red", lwd = 2)
## NOT a straight line: earnings stay fairly flat up to about $50K in cost,
## then climb faster among the most expensive colleges (a curve that bends upward)

## Model 1: straight-line regression (remember: lm(y ~ x))
model1 <- lm(earnings_k ~ cost_k, data = colleges)
summary(model1)		## R-squared = 0.226
plot(model1)		## residual plot shows a U-shaped pattern -- the line misses the bend

## Model 2: log of earnings (common for dollar amounts)
model2 <- lm(log(earnings_k) ~ cost_k, data = colleges)
summary(model2)		## R-squared = 0.208 -- worse, and the bend is in x, not y

## Model 3: square the cost (same idea as lexpf^2 in lecture)
## Squaring stretches out the high-cost colleges, which straightens an upward bend
plot(colleges$cost_k^2, colleges$earnings_k)
smooth2 <- smooth.spline(colleges$cost_k^2, colleges$earnings_k, spar = 1)
lines(smooth2, col = "red", lwd = 2)		## much closer to a straight line
model3 <- lm(earnings_k ~ I(cost_k^2), data = colleges)
summary(model3)		## R-squared = 0.263 -- best of the three
plot(model3)		## residual plot is flatter than model 1
## Equation: predicted earnings_k = 47.762 + 0.00401 * cost_k^2

## What the equation predicts at a few costs (easier to explain than "cost squared")
predict(model3, newdata = data.frame(cost_k = c(20, 40, 60, 80)))
## $20K -> $49.4K,  $40K -> $54.2K,  $60K -> $62.2K,  $80K -> $73.4K
## Going from $20K to $40K is associated with about $4.8K more in earnings,
## but going from $60K to $80K is associated with about $11.2K more


## Graph A (first look): original scale, points by school type, straight line + smoothed curve
## First plot() sets up the axes using the full range of the data; points() adds the rest
plot(colleges$cost_k[colleges$type == "Public"], colleges$earnings_k[colleges$type == "Public"],
	xlim = range(colleges$cost_k), ylim = range(colleges$earnings_k),
	col = typecol[1], pch = typepch[1], las = 1,
	main = "Cost vs. Earnings: A Straight Line Misses the Bend",
	xlab = "Cost of Attendance per Year ($ thousands)",
	ylab = "Median Earnings 10 Years After Entry ($ thousands)")
points(colleges$cost_k[colleges$type == "Private Nonprofit"],
	colleges$earnings_k[colleges$type == "Private Nonprofit"], col = typecol[2], pch = typepch[2])
points(colleges$cost_k[colleges$type == "For-Profit"],
	colleges$earnings_k[colleges$type == "For-Profit"], col = typecol[3], pch = typepch[3])
abline(model1, lwd = 3)
lines(smooth, col = "orange", lwd = 3, lty = 2)
legend(10, 142, c(levels(colleges$type), "Straight-line fit", "Smoothed trend"),
	col = c(solidcol, "black", "orange"), pch = c(typepch, NA, NA),
	lty = c(NA, NA, NA, 1, 2), lwd = c(NA, NA, NA, 3, 3), bty = "n")


## Graph B (final): cost squared on the x-axis, straight regression line, equation
## Top axis shows the actual cost so the reader doesn't have to think in "squared dollars"
par(mar = c(5, 4, 6, 2))		## extra top margin for the second axis
plot(colleges$cost_k[colleges$type == "Public"]^2, colleges$earnings_k[colleges$type == "Public"],
	xlim = range(colleges$cost_k^2), ylim = range(colleges$earnings_k),
	col = typecol[1], pch = typepch[1], las = 1,
	main = "",
	xlab = "Cost of Attendance per Year, Squared ($ thousands squared)",
	ylab = "Median Earnings 10 Years After Entry ($ thousands)")
title("Do More Expensive Colleges Pay Off?", line = 4)
points(colleges$cost_k[colleges$type == "Private Nonprofit"]^2,
	colleges$earnings_k[colleges$type == "Private Nonprofit"], col = typecol[2], pch = typepch[2])
points(colleges$cost_k[colleges$type == "For-Profit"]^2,
	colleges$earnings_k[colleges$type == "For-Profit"], col = typecol[3], pch = typepch[3])
abline(model3, lwd = 3)
axis(3, at = c(20, 40, 60, 80, 90)^2, labels = c("$20K", "$40K", "$60K", "$80K", "$90K"),
	col.axis = "gray30")
mtext("Actual cost per year", side = 3, line = 2, cex = 0.8, col = "gray30")
text(100, 140, labels = "Predicted Earnings = 47.76 + 0.00401 x Cost squared", adj = 0, font = 2)
text(100, 133, labels = "(earnings and cost in $ thousands)", adj = 0)
legend(100, 128, levels(colleges$type), col = solidcol, pch = typepch, bty = "n")
par(mar = c(5, 4, 4, 2))		## reset margins

## Correlation overall and within each school type
cor(colleges$cost, colleges$earnings)
cor(colleges$cost[colleges$type == "Public"], colleges$earnings[colleges$type == "Public"])
cor(colleges$cost[colleges$type == "Private Nonprofit"], colleges$earnings[colleges$type == "Private Nonprofit"])
cor(colleges$cost[colleges$type == "For-Profit"], colleges$earnings[colleges$type == "For-Profit"])



##### 7. Extra graph 1: sticker price vs. net price #####
pricebytype <- aggregate(cbind(cost, netprice) ~ type, data = colleges, FUN = mean)
pricebytype
pricemat <- rbind(pricebytype$cost, pricebytype$netprice) / 1000	## rows = sticker, net
colnames(pricemat) <- as.character(pricebytype$type)

bp <- barplot(pricemat, beside = T, col = c("gray70", "steelblue"), las = 1,
	ylim = c(0, 65), main = "Sticker Price vs. What Students Actually Pay",
	ylab = "Average Price per Year ($ thousands)")
text(bp, pricemat + 3, labels = paste("$", round(pricemat, 1), "K", sep = ""))
legend("topright", c("Sticker price (cost of attendance)", "Net price (after grants)"),
	fill = c("gray70", "steelblue"), bty = "n")



##### 8. Extra graph 2: Pell share vs. earnings, with cut-off lines #####
medearn <- median(colleges$earnings_k)		## national median across colleges
medearn

## How many colleges beat the median, for mostly low-income vs. mostly higher-income colleges?
mean(colleges$earnings_k[colleges$pell > 50] > medearn)		## Pell above 50%
mean(colleges$earnings_k[colleges$pell <= 25] > medearn)	## Pell 25% or below
sum(colleges$pell > 50)
sum(colleges$pell <= 25)

plot(colleges$pell, colleges$earnings_k, col = rgb(0.3, 0.3, 0.3, 0.35), pch = 16, las = 1,
	main = "Colleges Serving More Low-Income Students Report Lower Earnings",
	xlab = "Students Receiving Pell Grants (%)",
	ylab = "Median Earnings 10 Years After Entry ($ thousands)")
abline(v = 50, col = "red", lty = 2, lwd = 2)			## majority low-income cut-off
abline(h = medearn, col = "blue", lty = 2, lwd = 2)		## national median earnings
abline(v = 25, col = "darkgreen", lty = 2, lwd = 2)		## mostly higher-income cut-off
pct_hi <- round(100 * mean(colleges$earnings_k[colleges$pell > 50] > medearn))
pct_lo <- round(100 * mean(colleges$earnings_k[colleges$pell <= 25] > medearn))
text(52, 135, labels = paste("Pell above 50%:\n", pct_hi, "% beat the median", sep = ""), adj = 0, col = "red")
text(24, 135, labels = paste("Pell 25% or less:\n", pct_lo, "% beat the median", sep = ""), adj = 1, col = "darkgreen")
text(97, medearn + 3, labels = paste("Median: $", round(medearn, 1), "K", sep = ""), adj = 1, col = "blue")



##### 9. Extra graph 3: debt compared with earnings #####
tapply(colleges$debtratio, colleges$type, summary)

boxplot(debtratio ~ type, data = colleges, col = typecol, las = 1,
	main = "Graduate Debt as a Share of One Year's Earnings",
	xlab = "", ylab = "Median Debt / Median Earnings (%)")
abline(h = 50, col = "red", lty = 2, lwd = 2)		## debt equal to half a year's pay
